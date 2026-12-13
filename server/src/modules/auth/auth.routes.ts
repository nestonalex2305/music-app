import { createHash, randomUUID, timingSafeEqual } from 'node:crypto';
import { Router } from 'express';
import { Prisma } from '@prisma/client';
import { env } from '../../config/env.js';
import { asyncRoute, HttpError, objectBody, requiredText } from '../../lib/http.js';
import { prisma } from '../../lib/prisma.js';
import {
  authRateLimit,
  clearSessionCookie,
  createSession,
  guestRateLimit,
  hashPassword,
  hashSessionToken,
  persistSession,
  requireAuth,
  setSessionCookie,
  sessionCookieToken,
  verifyPassword,
} from './auth.js';

export const authRouter = Router();

const dummyHash = `scrypt$softwave-login-dummy-salt$${Buffer.alloc(64).toString('base64url')}`;

const digest = (value: string) => createHash('sha256').update(value).digest();

authRouter.get('/config', (_request, response) => {
  response.json({ inviteRequired: Boolean(env.inviteCode) });
});

// Lets a visitor use the app without a username or password. The account lives only
// as long as this browser's session, and its password hash can never match.
authRouter.post('/guest', guestRateLimit, asyncRoute(async (_request, response) => {
  const user = await prisma.user.create({
    data: {
      displayName: 'Guest',
      email: `guest-${randomUUID()}@guest.softwave.invalid`,
      passwordHash: 'guest',
      roleGrants: { create: { role: 'FAN' } },
    },
    include: { roleGrants: true },
  });
  await createSession(user.id, response);
  response.status(201).json({
    user: {
      id: user.id,
      email: user.email,
      displayName: user.displayName,
      roles: user.roleGrants.map((grant) => grant.role),
    },
  });
}));

authRouter.post('/register', authRateLimit, asyncRoute(async (request, response) => {
  const body = objectBody(request.body);
  if (env.inviteCode) {
    const supplied = typeof body.inviteCode === 'string' ? body.inviteCode.trim() : '';
    if (!timingSafeEqual(digest(supplied), digest(env.inviteCode))) {
      throw new HttpError(403, 'That invite code is not valid.');
    }
  }
  const displayName = requiredText(body, 'displayName', 'Name', 120);
  const email = requiredText(body, 'email', 'Email', 320).toLowerCase();
  const password = body.password;
  if (!/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(email)) {
    throw new HttpError(400, 'Enter a valid email address.');
  }
  if (typeof password !== 'string' || password.length < 12 || password.length > 128) {
    throw new HttpError(400, 'Password must be at least 12 characters.');
  }

  try {
    const passwordHash = await hashPassword(password);
    const { user, sessionToken } = await prisma.$transaction(async (transaction) => {
      const createdUser = await transaction.user.create({
        data: {
          displayName,
          email,
          passwordHash,
          roleGrants: { create: { role: 'FAN' } },
        },
        include: { roleGrants: true },
      });
      const token = await persistSession(createdUser.id, (data) => transaction.session.create({ data }));
      return { user: createdUser, sessionToken: token };
    });
    setSessionCookie(response, sessionToken);
    response.status(201).json({
      user: {
        id: user.id,
        email: user.email,
        displayName: user.displayName,
        roles: user.roleGrants.map((grant) => grant.role),
      },
    });
  } catch (error) {
    if (error instanceof Prisma.PrismaClientKnownRequestError && error.code === 'P2002') {
      throw new HttpError(409, 'An account already exists for that email.');
    }
    throw error;
  }
}));

authRouter.post('/login', authRateLimit, asyncRoute(async (request, response) => {
  const body = objectBody(request.body);
  const email = requiredText(body, 'email', 'Email', 320).toLowerCase();
  const password = body.password;
  if (typeof password !== 'string' || password.length > 128) {
    throw new HttpError(400, 'Email or password is incorrect.');
  }
  const user = await prisma.user.findUnique({
    where: { email },
    include: { roleGrants: true },
  });
  const passwordMatches = await verifyPassword(password, user?.passwordHash ?? dummyHash);
  if (!user || !passwordMatches) {
    throw new HttpError(401, 'Email or password is incorrect.');
  }

  await createSession(user.id, response);
  response.json({
    user: {
      id: user.id,
      email: user.email,
      displayName: user.displayName,
      roles: user.roleGrants.map((grant) => grant.role),
    },
  });
}));

authRouter.post('/logout', asyncRoute(async (request, response) => {
  const token = sessionCookieToken(request);
  if (token) {
    await prisma.session.deleteMany({ where: { tokenHash: hashSessionToken(token) } });
  }
  clearSessionCookie(response);
  response.status(204).end();
}));

authRouter.get('/me', requireAuth, asyncRoute(async (request, response) => {
  response.json({ user: request.authUser });
}));
