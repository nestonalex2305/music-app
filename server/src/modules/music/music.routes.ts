import { randomBytes } from 'node:crypto';
import { Router } from 'express';
import { rateLimit } from 'express-rate-limit';
import { Prisma } from '@prisma/client';
import type { ArtistProfile, OrchestraProfile } from '@prisma/client';
import { asyncRoute, HttpError, objectBody, optionalText, optionalTextList, requiredText } from '../../lib/http.js';
import { prisma } from '../../lib/prisma.js';
import { sampleMembers, withSampleFlag } from '../../lib/samples.js';
import { createUpload, isOwnFile, removeFile, uploadsEnabled } from '../../lib/storage.js';
import { requireAuth } from '../auth/auth.js';

export const musicRouter = Router();

type ProfileKind = 'artist' | 'orchestra';
const UUID_PATTERN = /^[0-9a-f]{8}-[0-9a-f]{4}-[1-8][0-9a-f]{3}-[89ab][0-9a-f]{3}-[0-9a-f]{12}$/i;

musicRouter.param('id', (_request, _response, next, id) => {
  if (!UUID_PATTERN.test(id)) {
    next(new HttpError(400, 'Profile or content ID must be a valid UUID.'));
    return;
  }
  next();
});

function currentUserId(request: Express.Request): string {
  if (!request.authUser) throw new HttpError(401, 'Sign in to continue.');
  return request.authUser.id;
}

function profileKind(value: string): ProfileKind {
  if (value === 'artist' || value === 'orchestra') return value;
  throw new HttpError(404, 'Profile not found.');
}

function makeSlug(displayName: string): string {
  const base = displayName.toLowerCase().normalize('NFKD').replace(/[\u0300-\u036f]/g, '')
    .replace(/[^a-z0-9]+/g, '-').replace(/^-|-$/g, '').slice(0, 80) || 'profile';
  return `${base}-${randomBytes(3).toString('hex')}`;
}

function externalMediaUrl(body: Record<string, unknown>): string | undefined {
  const value = optionalText(body, 'mediaUrl', 'Media URL', 2000);
  if (!value) return undefined;
  let url: URL;
  try {
    url = new URL(value);
  } catch {
    throw new HttpError(400, 'Media URL must be a valid HTTPS URL.');
  }
  if (url.protocol !== 'https:') throw new HttpError(400, 'Media URL must use HTTPS.');
  return url.toString();
}

// Profile pictures are pasted links: HTTPS, or a bundled local sample path used by test data.
function imageField(body: Record<string, unknown>, key: string, label: string): string | undefined {
  if (body[key] === undefined) return undefined;
  const value = optionalText(body, key, label, 2000);
  if (!value || /^samples\/[a-z0-9-]+\.(jpg|png|webp)$/.test(value)) return value;
  let url: URL;
  try {
    url = new URL(value);
  } catch {
    throw new HttpError(400, `${label} must be a valid HTTPS link.`);
  }
  if (url.protocol !== 'https:') throw new HttpError(400, `${label} must use HTTPS.`);
  return url.toString();
}

async function canManageOrchestra(userId: string, orchestraProfileId: string): Promise<boolean> {
  const membership = await prisma.orchestraMember.findUnique({
    where: { userId_orchestraProfileId: { userId, orchestraProfileId } },
  });
  return Boolean(membership && ['OWNER', 'MANAGER'].includes(membership.role));
}

async function assertCanManageProfile(userId: string, kind: ProfileKind, id: string): Promise<void> {
  if (kind === 'artist') {
    const profile = await prisma.artistProfile.findUnique({ where: { id }, select: { ownerId: true } });
    if (!profile || profile.ownerId !== userId) throw new HttpError(404, 'Profile not found.');
    return;
  }
  if (!(await canManageOrchestra(userId, id))) throw new HttpError(404, 'Profile not found.');
}

const uploadRateLimit = rateLimit({
  windowMs: 60 * 60 * 1000,
  limit: 30,
  standardHeaders: true,
  legacyHeaders: false,
  message: { error: 'Too many uploads. Try again later.' },
});

musicRouter.get('/uploads/config', (_request, response) => {
  response.json({ enabled: uploadsEnabled });
});

musicRouter.post('/profiles/:kind/:id/uploads', requireAuth, uploadRateLimit, asyncRoute(async (request, response) => {
  const userId = currentUserId(request);
  const kind = profileKind(request.params.kind);
  await assertCanManageProfile(userId, kind, request.params.id);
  // Guest accounts cost nothing to make, so they may not fill the storage.
  if (request.authUser!.email.endsWith('@guest.softwave.invalid')) {
    throw new HttpError(403, 'Create an account to upload files.');
  }
  const body = objectBody(request.body);
  response.status(201).json(await createUpload(`${kind}/${request.params.id}`, body.contentType, body.size));
}));

// Prisma cannot match array items case-insensitively, so genre matching is done in SQL.
async function idsMatchingGenre(table: 'artist_profiles' | 'orchestra_profiles', genre: string): Promise<string[]> {
  const rows = await prisma.$queryRaw<Array<{ id: string }>>`
    SELECT id::text AS id FROM ${Prisma.raw(`"music"."${table}"`)}
    WHERE "isPublished" AND EXISTS (
      SELECT 1 FROM unnest(genres) AS item WHERE strpos(lower(item), lower(${genre})) > 0
    )`;
  return rows.map((row) => row.id);
}

musicRouter.get('/profiles', asyncRoute(async (request, response) => {
  const query = typeof request.query.q === 'string' ? request.query.q.trim().slice(0, 100) : '';
  const city = typeof request.query.city === 'string' ? request.query.city.trim().slice(0, 120) : '';
  const genre = typeof request.query.genre === 'string' ? request.query.genre.trim().slice(0, 80) : '';
  const [artistGenreIds, orchestraGenreIds] = genre
    ? await Promise.all([idsMatchingGenre('artist_profiles', genre), idsMatchingGenre('orchestra_profiles', genre)])
    : [undefined, undefined];
  const [artistProfiles, orchestraProfiles] = await prisma.$transaction([
    prisma.artistProfile.findMany({
      where: {
        isPublished: true,
        hiddenAt: null,
        ...(query ? { OR: [{ displayName: { contains: query, mode: 'insensitive' as const } }, { bio: { contains: query, mode: 'insensitive' as const } }] } : {}),
        ...(city ? { city: { contains: city, mode: 'insensitive' as const } } : {}),
        ...(artistGenreIds ? { id: { in: artistGenreIds } } : {}),
      },
      select: {
        id: true, slug: true, displayName: true, bio: true, city: true, country: true, genres: true, languages: true,
        headline: true, imageUrl: true, coverUrl: true, verifiedAt: true,
        _count: { select: { followers: true } },
      },
      orderBy: { displayName: 'asc' },
      take: 100,
    }),
    prisma.orchestraProfile.findMany({
      where: {
        isPublished: true,
        hiddenAt: null,
        ...(query ? { OR: [{ displayName: { contains: query, mode: 'insensitive' as const } }, { bio: { contains: query, mode: 'insensitive' as const } }] } : {}),
        // AND keeps this city OR from overwriting the name/bio OR above.
        ...(city ? { AND: [{ OR: [{ city: { contains: city, mode: 'insensitive' as const } }, { travelArea: { contains: city, mode: 'insensitive' as const } }] }] } : {}),
        ...(orchestraGenreIds ? { id: { in: orchestraGenreIds } } : {}),
      },
      select: {
        id: true, slug: true, displayName: true, bio: true, city: true, country: true, travelArea: true,
        genres: true, languages: true, ensembleSize: true, startingPriceMinor: true, currency: true,
        headline: true, imageUrl: true, coverUrl: true, verifiedAt: true,
        _count: { select: { followers: true } },
        members: sampleMembers,
      },
      orderBy: { displayName: 'asc' },
      take: 100,
    }),
  ]);
  response.json({ artists: artistProfiles, orchestras: orchestraProfiles.map(withSampleFlag) });
}));

musicRouter.get('/profiles/:kind/:id', asyncRoute(async (request, response) => {
  const kind = profileKind(request.params.kind);
  if (kind === 'artist') {
    const profile = await prisma.artistProfile.findFirst({
      where: { id: request.params.id, isPublished: true, hiddenAt: null },
      include: {
        _count: { select: { followers: true } },
        performances: { where: { status: 'PUBLISHED', hiddenAt: null }, include: { mediaAsset: { select: { publicUrl: true } } }, orderBy: { createdAt: 'desc' } },
        releases: { where: { status: 'PUBLISHED', hiddenAt: null }, include: { tracks: { orderBy: { createdAt: 'asc' } } }, orderBy: { releaseDate: 'desc' } },
      },
    });
    if (!profile) throw new HttpError(404, 'Profile not found.');
    response.json({ kind, profile });
    return;
  }
  const profile = await prisma.orchestraProfile.findFirst({
    where: { id: request.params.id, isPublished: true, hiddenAt: null },
    include: {
      _count: { select: { followers: true } },
      performances: { where: { status: 'PUBLISHED', hiddenAt: null }, include: { mediaAsset: { select: { publicUrl: true } } }, orderBy: { createdAt: 'desc' } },
      servicePackages: { orderBy: { priceMinor: 'asc' } },
      members: sampleMembers,
    },
  });
  if (!profile) throw new HttpError(404, 'Profile not found.');
  response.json({ kind, profile: withSampleFlag(profile) });
}));

musicRouter.get('/me/profiles', requireAuth, asyncRoute(async (request, response) => {
  const userId = currentUserId(request);
  const [artistProfiles, orchestraMemberships] = await prisma.$transaction([
    prisma.artistProfile.findMany({
      where: { ownerId: userId },
      include: {
        _count: { select: { followers: true } },
        performances: { include: { mediaAsset: true }, orderBy: { createdAt: 'desc' } },
        releases: { include: { tracks: true }, orderBy: { createdAt: 'desc' } },
      },
      orderBy: { createdAt: 'asc' },
    }),
    prisma.orchestraMember.findMany({
      where: { userId },
      include: {
        orchestraProfile: {
          include: { _count: { select: { followers: true } }, performances: { include: { mediaAsset: true }, orderBy: { createdAt: 'desc' } } },
        },
      },
      orderBy: { createdAt: 'asc' },
    }),
  ]);
  response.json({
    artists: artistProfiles,
    orchestras: orchestraMemberships.map(({ orchestraProfile, role }) => ({ ...orchestraProfile, membershipRole: role })),
  });
}));

musicRouter.post('/profiles/artist', requireAuth, asyncRoute(async (request, response) => {
  const userId = currentUserId(request);
  const body = objectBody(request.body);
  const displayName = requiredText(body, 'displayName', 'Artist name', 160);
  const profile = await prisma.$transaction(async (transaction) => {
    const created = await transaction.artistProfile.create({
      data: {
        ownerId: userId,
        slug: makeSlug(displayName),
        displayName,
        bio: optionalText(body, 'bio', 'Biography', 3000),
        city: optionalText(body, 'city', 'City', 120),
        country: optionalText(body, 'country', 'Country', 80) || 'India',
        genres: optionalTextList(body, 'genres', 'Genres'),
        languages: optionalTextList(body, 'languages', 'Languages'),
      },
    });
    await transaction.roleGrant.upsert({
      where: { userId_role: { userId, role: 'ARTIST' } },
      update: {},
      create: { userId, role: 'ARTIST' },
    });
    return created;
  });
  response.status(201).json({ profile });
}));

musicRouter.post('/profiles/orchestra', requireAuth, asyncRoute(async (request, response) => {
  const userId = currentUserId(request);
  const body = objectBody(request.body);
  const displayName = requiredText(body, 'displayName', 'Orchestra name', 160);
  const startingPrice = body.startingPriceMinor;
  if (startingPrice !== undefined && startingPrice !== null
    && (!Number.isSafeInteger(startingPrice) || Number(startingPrice) < 0 || Number(startingPrice) > 2_000_000_000)) {
    throw new HttpError(400, 'Starting price must be a valid amount in minor currency units.');
  }
  const profile = await prisma.$transaction(async (transaction) => {
    const created = await transaction.orchestraProfile.create({
      data: {
        slug: makeSlug(displayName),
        displayName,
        bio: optionalText(body, 'bio', 'Biography', 3000),
        city: optionalText(body, 'city', 'City', 120),
        country: optionalText(body, 'country', 'Country', 80) || 'India',
        travelArea: optionalText(body, 'travelArea', 'Travel area', 500),
        genres: optionalTextList(body, 'genres', 'Genres'),
        languages: optionalTextList(body, 'languages', 'Languages'),
        ensembleSize: optionalText(body, 'ensembleSize', 'Ensemble size', 120),
        startingPriceMinor: startingPrice === undefined || startingPrice === null ? null : Number(startingPrice),
        members: { create: { userId, role: 'OWNER' } },
      },
    });
    await transaction.roleGrant.upsert({
      where: { userId_role: { userId, role: 'ARTIST' } },
      update: {},
      create: { userId, role: 'ARTIST' },
    });
    return created;
  });
  response.status(201).json({ profile });
}));

musicRouter.patch('/profiles/:kind/:id', requireAuth, asyncRoute(async (request, response) => {
  const userId = currentUserId(request);
  const kind = profileKind(request.params.kind);
  await assertCanManageProfile(userId, kind, request.params.id);
  const body = objectBody(request.body);
  const displayName = body.displayName === undefined ? undefined : requiredText(body, 'displayName', 'Name', 160);
  const bio = body.bio === undefined ? undefined : optionalText(body, 'bio', 'Biography', 3000);
  const city = body.city === undefined ? undefined : optionalText(body, 'city', 'City', 120);
  const country = body.country === undefined ? undefined : optionalText(body, 'country', 'Country', 80);
  const genres = body.genres === undefined ? undefined : optionalTextList(body, 'genres', 'Genres');
  const languages = body.languages === undefined ? undefined : optionalTextList(body, 'languages', 'Languages');
  if (body.isPublished !== undefined && typeof body.isPublished !== 'boolean') {
    throw new HttpError(400, 'isPublished must be true or false.');
  }
  const isPublished = body.isPublished as boolean | undefined;
  const headline = body.headline === undefined ? undefined : optionalText(body, 'headline', 'Tagline', 160);
  const imageUrl = imageField(body, 'imageUrl', 'Profile photo link');
  const coverUrl = imageField(body, 'coverUrl', 'Cover photo link');

  const current = displayName === undefined ? null : kind === 'artist'
    ? await prisma.artistProfile.findUnique({ where: { id: request.params.id }, select: { displayName: true } })
    : await prisma.orchestraProfile.findUnique({ where: { id: request.params.id }, select: { displayName: true } });
  const verifiedAt = current && current.displayName !== displayName ? null : undefined;

  if (kind === 'artist') {
    const profile = await prisma.artistProfile.update({
      where: { id: request.params.id },
      data: { displayName, bio, city, country, genres, languages, isPublished, headline, imageUrl, coverUrl, verifiedAt },
    });
    response.json({ profile });
    return;
  }
  const travelArea = body.travelArea === undefined ? undefined : optionalText(body, 'travelArea', 'Travel area', 500);
  const ensembleSize = body.ensembleSize === undefined ? undefined : optionalText(body, 'ensembleSize', 'Ensemble size', 120);
  const startingPrice = body.startingPriceMinor;
  if (startingPrice !== undefined && startingPrice !== null
    && (!Number.isSafeInteger(startingPrice) || Number(startingPrice) < 0 || Number(startingPrice) > 2_000_000_000)) {
    throw new HttpError(400, 'Starting price must be a valid amount in minor currency units.');
  }
  const profile = await prisma.orchestraProfile.update({
    where: { id: request.params.id },
    data: {
      displayName, bio, city, country, genres, languages, isPublished, travelArea, ensembleSize,
      headline, imageUrl, coverUrl, verifiedAt,
      startingPriceMinor: startingPrice === undefined ? undefined : startingPrice === null ? null : Number(startingPrice),
    },
  });
  response.json({ profile });
}));

musicRouter.post('/profiles/:kind/:id/performances', requireAuth, asyncRoute(async (request, response) => {
  const userId = currentUserId(request);
  const kind = profileKind(request.params.kind);
  await assertCanManageProfile(userId, kind, request.params.id);
  const body = objectBody(request.body);
  const title = requiredText(body, 'title', 'Performance title', 180);
  if (body.isPublished !== undefined && typeof body.isPublished !== 'boolean') {
    throw new HttpError(400, 'isPublished must be true or false.');
  }
  const mediaUrl = externalMediaUrl(body);
  const performance = await prisma.$transaction(async (transaction) => {
    const mediaAsset = mediaUrl
      ? await transaction.mediaAsset.create({ data: { provider: 'external', publicUrl: mediaUrl } })
      : undefined;
    return transaction.performance.create({
      data: {
        title,
        description: optionalText(body, 'description', 'Description', 2000),
        genre: optionalText(body, 'genre', 'Genre', 100),
        status: body.isPublished === true ? 'PUBLISHED' : 'DRAFT',
        artistProfileId: kind === 'artist' ? request.params.id : null,
        orchestraProfileId: kind === 'orchestra' ? request.params.id : null,
        mediaAssetId: mediaAsset?.id,
      },
      include: { mediaAsset: true },
    });
  });
  response.status(201).json({ performance });
}));

musicRouter.post('/profiles/artist/:id/releases', requireAuth, asyncRoute(async (request, response) => {
  const userId = currentUserId(request);
  await assertCanManageProfile(userId, 'artist', request.params.id);
  const body = objectBody(request.body);
  const title = requiredText(body, 'title', 'Release title', 180);
  if (body.isPublished !== undefined && typeof body.isPublished !== 'boolean') {
    throw new HttpError(400, 'isPublished must be true or false.');
  }
  const trackTitles = optionalTextList(body, 'tracks', 'Tracks', 30);
  const release = await prisma.musicRelease.create({
    data: {
      artistProfileId: request.params.id,
      title,
      releaseType: optionalText(body, 'releaseType', 'Release type', 40) || 'SINGLE',
      status: body.isPublished === true ? 'PUBLISHED' : 'DRAFT',
      tracks: { create: trackTitles.map((trackTitle) => ({ title: trackTitle })) },
    },
    include: { tracks: true },
  });
  response.status(201).json({ release });
}));

function audioLink(value: unknown): string | null {
  if (value === undefined || value === null || value === '') return null;
  if (typeof value !== 'string' || value.length > 2000) throw new HttpError(400, 'Audio must be an uploaded file or an HTTPS link.');
  if (isOwnFile(value)) return value;
  let url: URL;
  try {
    url = new URL(value);
  } catch {
    throw new HttpError(400, 'Audio must be an uploaded file or an HTTPS link.');
  }
  if (url.protocol !== 'https:') throw new HttpError(400, 'Audio link must use HTTPS.');
  return url.toString();
}

async function ownedTrack(userId: string, id: string) {
  const track = await prisma.musicTrack.findUnique({ where: { id }, include: { release: { include: { artistProfile: { select: { ownerId: true } } } } } });
  if (!track || track.release.artistProfile.ownerId !== userId) throw new HttpError(404, 'Track not found.');
  return track;
}

musicRouter.post('/releases/:id/tracks', requireAuth, asyncRoute(async (request, response) => {
  const userId = currentUserId(request);
  const release = await prisma.musicRelease.findUnique({
    where: { id: request.params.id },
    include: { artistProfile: { select: { ownerId: true } }, _count: { select: { tracks: true } } },
  });
  if (!release || release.artistProfile.ownerId !== userId) throw new HttpError(404, 'Release not found.');
  if (release._count.tracks >= 30) throw new HttpError(409, 'A release can have up to 30 tracks.');
  const body = objectBody(request.body);
  const track = await prisma.musicTrack.create({
    data: { releaseId: release.id, title: requiredText(body, 'title', 'Track title', 180), audioUrl: audioLink(body.audioUrl) },
  });
  response.status(201).json({ track });
}));

musicRouter.patch('/tracks/:id', requireAuth, asyncRoute(async (request, response) => {
  const track = await ownedTrack(currentUserId(request), request.params.id);
  const body = objectBody(request.body);
  const audioUrl = body.audioUrl === undefined ? undefined : audioLink(body.audioUrl);
  const updated = await prisma.musicTrack.update({
    where: { id: track.id },
    data: {
      ...(body.title === undefined ? {} : { title: requiredText(body, 'title', 'Track title', 180) }),
      ...(audioUrl === undefined ? {} : { audioUrl }),
    },
  });
  if (audioUrl !== undefined && track.audioUrl !== updated.audioUrl) await removeFile(track.audioUrl);
  response.json({ track: updated });
}));

musicRouter.delete('/tracks/:id', requireAuth, asyncRoute(async (request, response) => {
  const track = await ownedTrack(currentUserId(request), request.params.id);
  await prisma.musicTrack.delete({ where: { id: track.id } });
  await removeFile(track.audioUrl);
  response.status(204).end();
}));

musicRouter.patch('/performances/:id', requireAuth, asyncRoute(async (request, response) => {
  const userId = currentUserId(request);
  const performance = await prisma.performance.findUnique({
    where: { id: request.params.id },
    include: { artistProfile: true, orchestraProfile: true },
  });
  if (!performance) throw new HttpError(404, 'Performance not found.');
  if (!performance.artistProfile && !performance.orchestraProfile) throw new HttpError(404, 'Performance not found.');
  if (performance.artistProfile && performance.artistProfile.ownerId !== userId) throw new HttpError(404, 'Performance not found.');
  if (performance.orchestraProfile && !(await canManageOrchestra(userId, performance.orchestraProfile.id))) {
    throw new HttpError(404, 'Performance not found.');
  }
  const body = objectBody(request.body);
  if (body.isPublished !== undefined && typeof body.isPublished !== 'boolean') {
    throw new HttpError(400, 'isPublished must be true or false.');
  }
  const updated = await prisma.performance.update({
    where: { id: performance.id },
    data: {
      ...(body.isPublished === undefined ? {} : { status: body.isPublished ? 'PUBLISHED' : 'DRAFT' }),
      ...(body.title === undefined ? {} : { title: requiredText(body, 'title', 'Performance title', 180) }),
      ...(body.description === undefined ? {} : { description: optionalText(body, 'description', 'Description', 2000) }),
      ...(body.genre === undefined ? {} : { genre: optionalText(body, 'genre', 'Genre', 100) }),
    },
  });
  response.json({ performance: updated });
}));

musicRouter.patch('/releases/:id', requireAuth, asyncRoute(async (request, response) => {
  const userId = currentUserId(request);
  const body = objectBody(request.body);
  if (typeof body.isPublished !== 'boolean') throw new HttpError(400, 'isPublished must be true or false.');
  const release = await prisma.musicRelease.findUnique({
    where: { id: request.params.id },
    include: { artistProfile: { select: { ownerId: true, isPublished: true } } },
  });
  if (!release || release.artistProfile.ownerId !== userId) throw new HttpError(404, 'Release not found.');
  const updated = await prisma.musicRelease.update({
    where: { id: release.id },
    data: { status: body.isPublished ? 'PUBLISHED' : 'DRAFT' },
  });
  response.json({ release: updated });
}));

musicRouter.post('/profiles/:kind/:id/follow', requireAuth, asyncRoute(async (request, response) => {
  const userId = currentUserId(request);
  const kind = profileKind(request.params.kind);
  const counts = kind === 'artist'
    ? await prisma.artistProfile.findFirst({ where: { id: request.params.id, isPublished: true, hiddenAt: null }, select: { ownerId: true } })
    : await prisma.orchestraProfile.findFirst({ where: { id: request.params.id, isPublished: true, hiddenAt: null }, select: { members: { where: { userId }, select: { id: true } } } });
  if (!counts) throw new HttpError(404, 'Profile not found.');
  if (kind === 'artist' && 'ownerId' in counts && counts.ownerId === userId) {
    throw new HttpError(400, 'You cannot follow your own profile.');
  }
  if (kind === 'orchestra' && 'members' in counts && counts.members.length) {
    throw new HttpError(400, 'Orchestra members cannot follow their own organisation.');
  }
  if (kind === 'artist') {
    await prisma.artistFollower.upsert({
      where: { userId_artistProfileId: { userId, artistProfileId: request.params.id } },
      update: {},
      create: { userId, artistProfileId: request.params.id },
    });
    const followerCount = await prisma.artistFollower.count({ where: { artistProfileId: request.params.id } });
    response.json({ following: true, followerCount });
    return;
  }
  await prisma.orchestraFollower.upsert({
    where: { userId_orchestraProfileId: { userId, orchestraProfileId: request.params.id } },
    update: {},
    create: { userId, orchestraProfileId: request.params.id },
  });
  const followerCount = await prisma.orchestraFollower.count({ where: { orchestraProfileId: request.params.id } });
  response.json({ following: true, followerCount });
}));

musicRouter.delete('/profiles/:kind/:id/follow', requireAuth, asyncRoute(async (request, response) => {
  const userId = currentUserId(request);
  const kind = profileKind(request.params.kind);
  if (kind === 'artist') {
    await prisma.artistFollower.deleteMany({ where: { userId, artistProfileId: request.params.id } });
    const followerCount = await prisma.artistFollower.count({ where: { artistProfileId: request.params.id } });
    response.json({ following: false, followerCount });
    return;
  }
  await prisma.orchestraFollower.deleteMany({ where: { userId, orchestraProfileId: request.params.id } });
  const followerCount = await prisma.orchestraFollower.count({ where: { orchestraProfileId: request.params.id } });
  response.json({ following: false, followerCount });
}));

musicRouter.get('/me/follows', requireAuth, asyncRoute(async (request, response) => {
  const userId = currentUserId(request);
  const [artists, orchestras] = await prisma.$transaction([
    prisma.artistFollower.findMany({
      where: { userId, artistProfile: { hiddenAt: null } },
      include: { artistProfile: { include: { _count: { select: { followers: true } } } } },
      orderBy: { createdAt: 'desc' },
    }),
    prisma.orchestraFollower.findMany({
      where: { userId, orchestraProfile: { hiddenAt: null } },
      include: { orchestraProfile: { include: { _count: { select: { followers: true } } } } },
      orderBy: { createdAt: 'desc' },
    }),
  ]);
  response.json({
    artists: artists.map(({ artistProfile }) => artistProfile),
    orchestras: orchestras.map(({ orchestraProfile }) => orchestraProfile),
  });
}));

musicRouter.get('/me/shortlist', requireAuth, asyncRoute(async (request, response) => {
  const userId = currentUserId(request);
  const shortlists = await prisma.orchestraShortlist.findMany({
    where: { userId, orchestraProfile: { hiddenAt: null } },
    include: { orchestraProfile: { include: { _count: { select: { followers: true } } } } },
    orderBy: { createdAt: 'asc' },
  });
  response.json({ orchestras: shortlists.map(({ orchestraProfile }) => orchestraProfile) });
}));

musicRouter.put('/orchestras/:id/shortlist', requireAuth, asyncRoute(async (request, response) => {
  const userId = currentUserId(request);
  const profile = await prisma.orchestraProfile.findFirst({
    where: { id: request.params.id, isPublished: true, hiddenAt: null },
    select: { id: true },
  });
  if (!profile) throw new HttpError(404, 'Orchestra not found.');
  const existing = await prisma.orchestraShortlist.findUnique({
    where: { userId_orchestraProfileId: { userId, orchestraProfileId: profile.id } },
    select: { id: true },
  });
  if (!existing) {
    try {
      await prisma.$transaction(async (transaction) => {
        const count = await transaction.orchestraShortlist.count({ where: { userId, orchestraProfile: { hiddenAt: null } } });
        if (count >= 5) throw new HttpError(409, 'Your shortlist is full. Remove one orchestra before adding another.');
        await transaction.orchestraShortlist.create({ data: { userId, orchestraProfileId: profile.id } });
      }, { isolationLevel: 'Serializable' });
    } catch (error) {
      if (error instanceof Prisma.PrismaClientKnownRequestError && error.code === 'P2002') {
        // A concurrent request may have inserted the same idempotent shortlist row.
      } else if (error instanceof Prisma.PrismaClientKnownRequestError && error.code === 'P2034') {
        throw new HttpError(409, 'Your shortlist changed in another request. Reload and try again.');
      } else {
        throw error;
      }
    }
  }
  response.json({ shortlisted: true });
}));

musicRouter.delete('/orchestras/:id/shortlist', requireAuth, asyncRoute(async (request, response) => {
  const userId = currentUserId(request);
  await prisma.orchestraShortlist.deleteMany({
    where: { userId, orchestraProfileId: request.params.id },
  });
  response.json({ shortlisted: false });
}));

musicRouter.put('/tracks/:id/save', requireAuth, asyncRoute(async (request, response) => {
  const userId = currentUserId(request);
  const track = await prisma.musicTrack.findFirst({
    where: { id: request.params.id, release: { status: 'PUBLISHED', hiddenAt: null, artistProfile: { isPublished: true, hiddenAt: null } } },
    select: { id: true },
  });
  if (!track) throw new HttpError(404, 'Published track not found.');
  await prisma.savedTrack.upsert({
    where: { userId_trackId: { userId, trackId: track.id } },
    update: {},
    create: { userId, trackId: track.id },
  });
  response.json({ saved: true });
}));

musicRouter.delete('/tracks/:id/save', requireAuth, asyncRoute(async (request, response) => {
  const userId = currentUserId(request);
  await prisma.savedTrack.deleteMany({ where: { userId, trackId: request.params.id } });
  response.json({ saved: false });
}));

musicRouter.get('/me/saved-tracks', requireAuth, asyncRoute(async (request, response) => {
  const userId = currentUserId(request);
  const savedTracks = await prisma.savedTrack.findMany({
    where: { userId, track: { release: { hiddenAt: null, artistProfile: { hiddenAt: null } } } },
    include: { track: { include: { release: { include: { artistProfile: true } } } } },
    orderBy: { createdAt: 'desc' },
  });
  response.json({ savedTracks });
}));

export type PublicArtistProfile = ArtistProfile & { _count?: { followers: number } };
export type PublicOrchestraProfile = OrchestraProfile & { _count?: { followers: number } };
