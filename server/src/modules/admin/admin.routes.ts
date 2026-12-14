import { Router, type RequestHandler } from 'express';
import { rateLimit } from 'express-rate-limit';
import { asyncRoute, HttpError, objectBody, optionalText, requiredText } from '../../lib/http.js';
import { prisma } from '../../lib/prisma.js';
import { requireAuth } from '../auth/auth.js';

export const adminRouter = Router();

type ProfileKind = 'artist' | 'orchestra';
const UUID_PATTERN = /^[0-9a-f]{8}-[0-9a-f]{4}-[1-8][0-9a-f]{3}-[89ab][0-9a-f]{3}-[0-9a-f]{12}$/i;
const REPORT_REASONS = ['Fake or impersonation', 'Offensive content', 'Copyright', 'Scam or misleading', 'Other'];

adminRouter.param('id', (_request, _response, next, id) => {
  if (!UUID_PATTERN.test(id)) {
    next(new HttpError(400, 'Profile or content ID must be a valid UUID.'));
    return;
  }
  next();
});

function profileKind(value: string): ProfileKind {
  if (value === 'artist' || value === 'orchestra') return value;
  throw new HttpError(404, 'Profile not found.');
}

// Answers as if the route did not exist, so it tells other accounts nothing.
const requireAdmin: RequestHandler = (request, _response, next) => {
  next(request.authUser?.roles.includes('ADMIN') ? undefined : new HttpError(404, 'API route not found.'));
};
const admin = [requireAuth, requireAdmin];

const reportRateLimit = rateLimit({
  windowMs: 60 * 60 * 1000,
  limit: 10,
  standardHeaders: true,
  legacyHeaders: false,
  message: { error: 'Too many reports. Try again later.' },
});

adminRouter.post('/profiles/:kind/:id/reports', requireAuth, reportRateLimit, asyncRoute(async (request, response) => {
  const reporterId = request.authUser!.id;
  const kind = profileKind(request.params.kind);
  const where = { id: request.params.id, isPublished: true, hiddenAt: null };
  const profile = kind === 'artist'
    ? await prisma.artistProfile.findFirst({ where, select: { id: true } })
    : await prisma.orchestraProfile.findFirst({ where, select: { id: true } });
  if (!profile) throw new HttpError(404, 'Profile not found.');

  const body = objectBody(request.body);
  const reason = requiredText(body, 'reason', 'Reason', 60);
  if (!REPORT_REASONS.includes(reason)) throw new HttpError(400, 'Choose a reason from the list.');
  const details = optionalText(body, 'details', 'Details', 1000);
  const target = kind === 'artist' ? { artistProfileId: profile.id } : { orchestraProfileId: profile.id };

  let performanceId: string | null = null;
  if (body.performanceId) {
    const id = String(body.performanceId);
    const performance = UUID_PATTERN.test(id)
      ? await prisma.performance.findFirst({ where: { id, ...target, status: 'PUBLISHED', hiddenAt: null }, select: { id: true } })
      : null;
    if (!performance) throw new HttpError(404, 'Video not found on this profile.');
    performanceId = performance.id;
  }

  // One open report per person and subject; sending it again changes nothing.
  const existing = await prisma.contentReport.findFirst({
    where: { reporterId, ...target, performanceId, resolvedAt: null },
    select: { id: true },
  });
  if (!existing) {
    await prisma.contentReport.create({ data: { reporterId, ...target, performanceId, reason, details } });
  }
  response.status(201).json({ reported: true });
}));

const summary = { id: true, displayName: true, city: true, isPublished: true, verifiedAt: true, hiddenAt: true, hiddenReason: true } as const;

adminRouter.get('/admin/overview', admin, asyncRoute(async (_request, response) => {
  // Private drafts stay private: only pages that are or were visible are listed.
  const listed = { OR: [{ isPublished: true }, { hiddenAt: { not: null } }] };
  const [reports, artists, orchestras] = await prisma.$transaction([
    prisma.contentReport.findMany({
      where: { resolvedAt: null },
      include: {
        artistProfile: { select: summary },
        orchestraProfile: { select: summary },
        performance: { select: { id: true, title: true } },
        reporter: { select: { displayName: true } },
      },
      orderBy: { createdAt: 'asc' },
      take: 200,
    }),
    prisma.artistProfile.findMany({ where: listed, select: summary, orderBy: { createdAt: 'desc' }, take: 500 }),
    prisma.orchestraProfile.findMany({ where: listed, select: summary, orderBy: { createdAt: 'desc' }, take: 500 }),
  ]);
  response.json({
    reports: reports.map(({ artistProfile, orchestraProfile, performance, reporter, ...report }) => ({
      id: report.id,
      reason: report.reason,
      details: report.details,
      createdAt: report.createdAt,
      reportedBy: reporter.displayName,
      video: performance,
      kind: artistProfile ? 'artist' : 'orchestra',
      profile: artistProfile ?? orchestraProfile,
    })),
    profiles: [
      ...orchestras.map((profile) => ({ kind: 'orchestra', ...profile })),
      ...artists.map((profile) => ({ kind: 'artist', ...profile })),
    ],
  });
}));

/** Everything published on one page, including what is hidden, so it can be reviewed. */
adminRouter.get('/admin/profiles/:kind/:id/content', admin, asyncRoute(async (request, response) => {
  const kind = profileKind(request.params.kind);
  const owner = kind === 'artist' ? { artistProfileId: request.params.id } : { orchestraProfileId: request.params.id };
  const [videos, releases] = await prisma.$transaction([
    prisma.performance.findMany({
      where: { ...owner, status: 'PUBLISHED' },
      select: { id: true, title: true, description: true, hiddenAt: true, mediaAsset: { select: { publicUrl: true } } },
      orderBy: { createdAt: 'desc' },
    }),
    prisma.musicRelease.findMany({
      where: { artistProfileId: kind === 'artist' ? request.params.id : { in: [] }, status: 'PUBLISHED' },
      select: { id: true, title: true, hiddenAt: true, tracks: { select: { title: true } } },
      orderBy: { createdAt: 'desc' },
    }),
  ]);
  const where = { id: request.params.id };
  const profile = kind === 'artist'
    ? await prisma.artistProfile.findUnique({ where, select: { headline: true, bio: true, imageUrl: true, coverUrl: true } })
    : await prisma.orchestraProfile.findUnique({ where, select: { headline: true, bio: true, imageUrl: true, coverUrl: true } });
  if (!profile) throw new HttpError(404, 'Profile not found.');
  response.json({ profile, videos, releases });
}));

adminRouter.patch('/admin/profiles/:kind/:id', admin, asyncRoute(async (request, response) => {
  const kind = profileKind(request.params.kind);
  const body = objectBody(request.body);
  const data: { verifiedAt?: Date | null; hiddenAt?: Date | null; hiddenReason?: string } = {};
  if (typeof body.verified === 'boolean') data.verifiedAt = body.verified ? new Date() : null;
  if (body.hidden === true) {
    data.hiddenAt = new Date();
    // The owner reads this, so it must say something.
    data.hiddenReason = requiredText(body, 'reason', 'Reason', 500);
    data.verifiedAt = null;
  } else if (body.hidden === false) {
    data.hiddenAt = null;
    data.hiddenReason = '';
  }
  if (!Object.keys(data).length) throw new HttpError(400, 'Nothing to change.');
  const where = { id: request.params.id };
  const { count } = kind === 'artist'
    ? await prisma.artistProfile.updateMany({ where, data })
    : await prisma.orchestraProfile.updateMany({ where, data });
  if (!count) throw new HttpError(404, 'Profile not found.');
  response.status(204).end();
}));

function hiddenChange(value: unknown): { hiddenAt: Date | null } {
  const { hidden } = objectBody(value);
  if (typeof hidden !== 'boolean') throw new HttpError(400, 'hidden must be true or false.');
  return { hiddenAt: hidden ? new Date() : null };
}

adminRouter.patch('/admin/performances/:id', admin, asyncRoute(async (request, response) => {
  const { count } = await prisma.performance.updateMany({ where: { id: request.params.id }, data: hiddenChange(request.body) });
  if (!count) throw new HttpError(404, 'Performance not found.');
  response.status(204).end();
}));

adminRouter.patch('/admin/releases/:id', admin, asyncRoute(async (request, response) => {
  const { count } = await prisma.musicRelease.updateMany({ where: { id: request.params.id }, data: hiddenChange(request.body) });
  if (!count) throw new HttpError(404, 'Release not found.');
  response.status(204).end();
}));

adminRouter.post('/admin/reports/:id/resolve', admin, asyncRoute(async (request, response) => {
  const { count } = await prisma.contentReport.updateMany({
    where: { id: request.params.id, resolvedAt: null },
    data: { resolvedAt: new Date() },
  });
  if (!count) throw new HttpError(404, 'Report not found.');
  response.status(204).end();
}));
