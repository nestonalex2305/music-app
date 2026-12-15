import { createHash, randomUUID, timingSafeEqual } from 'node:crypto';
import { Router } from 'express';
import { Prisma } from '@prisma/client';
import { env } from '../../config/env.js';
import { emailEnabled, inBackground } from '../../lib/email.js';
import { asyncRoute, HttpError, objectBody, requiredText } from '../../lib/http.js';
import { prisma } from '../../lib/prisma.js';
import {
  authRateLimit,
  clearSessionCookie,
  createSession,
  emailRateLimit,
  guestRateLimit,
  hashPassword,
  hashSessionToken,
  isGuestEmail,
  persistSession,
  publicUser,
  requireAuth,
  setSessionCookie,
  sessionCookieToken,
  verifyPassword,
} from './auth.js';
import { deleteAccount } from './deleteAccount.js';
import { redeemToken, sendPasswordReset, sendVerification } from './emailLinks.js';

export const authRouter = Router();

const dummyHash = `scrypt$softwave-login-dummy-salt$${Buffer.alloc(64).toString('base64url')}`;

const digest = (value: string) => createHash('sha256').update(value).digest();

authRouter.get('/config', (_request, response) => {
  response.json({ inviteRequired: Boolean(env.inviteCode), emailEnabled: emailEnabled() });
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
  response.status(201).json({ user: publicUser(user) });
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
    inBackground(sendVerification(user));
    response.status(201).json({ user: publicUser(user) });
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
  response.json({ user: publicUser(user) });
}));

// Always answers the same way, so it cannot be used to find out who has an account.
authRouter.post('/forgot-password', emailRateLimit, asyncRoute(async (request, response) => {
  if (!emailEnabled()) throw new HttpError(503, 'Password reset by email is not switched on yet.');
  const email = requiredText(objectBody(request.body), 'email', 'Email', 320).toLowerCase();
  inBackground(prisma.user.findUnique({ where: { email } }).then(async (user) => {
    if (user && !isGuestEmail(user.email)) await sendPasswordReset(user);
  }));
  response.status(202).json({ sent: true });
}));

authRouter.post('/reset-password', emailRateLimit, asyncRoute(async (request, response) => {
  const body = objectBody(request.body);
  const token = requiredText(body, 'token', 'Reset link', 100);
  const password = body.password;
  if (typeof password !== 'string' || password.length < 12 || password.length > 128) {
    throw new HttpError(400, 'Password must be at least 12 characters.');
  }
  const userId = await redeemToken(token, 'reset');
  const passwordHash = await hashPassword(password);
  // The link reached their inbox, which also confirms the address. Other devices are signed out.
  await prisma.$transaction([
    prisma.user.update({ where: { id: userId }, data: { passwordHash, emailVerifiedAt: new Date() } }),
    prisma.session.deleteMany({ where: { userId } }),
    prisma.emailToken.deleteMany({ where: { userId } }),
  ]);
  await createSession(userId, response);
  const user = await prisma.user.findUniqueOrThrow({ where: { id: userId }, include: { roleGrants: true } });
  response.json({ user: publicUser(user) });
}));

authRouter.post('/verify-email', emailRateLimit, asyncRoute(async (request, response) => {
  const token = requiredText(objectBody(request.body), 'token', 'Confirmation link', 100);
  const userId = await redeemToken(token, 'verify');
  await prisma.user.update({ where: { id: userId }, data: { emailVerifiedAt: new Date() } });
  response.json({ verified: true });
}));

authRouter.post('/resend-verification', emailRateLimit, requireAuth, asyncRoute(async (request, response) => {
  if (!emailEnabled()) throw new HttpError(503, 'Email is not switched on yet.');
  const user = await prisma.user.findUniqueOrThrow({ where: { id: request.authUser!.id } });
  if (isGuestEmail(user.email)) throw new HttpError(400, 'Create an account first.');
  if (!user.emailVerifiedAt) inBackground(sendVerification(user));
  response.status(202).json({ sent: true });
}));

authRouter.post('/logout', asyncRoute(async (request, response) => {
  const token = sessionCookieToken(request);
  if (token) {
    await prisma.session.deleteMany({ where: { tokenHash: hashSessionToken(token) } });
  }
  clearSessionCookie(response);
  response.status(204).end();
}));

authRouter.post('/delete-account', authRateLimit, requireAuth, asyncRoute(async (request, response) => {
  const password = objectBody(request.body).password;
  const user = await prisma.user.findUniqueOrThrow({ where: { id: request.authUser!.id } });
  if (typeof password !== 'string' || password.length > 128 || !await verifyPassword(password, user.passwordHash)) {
    throw new HttpError(403, 'That password is not correct.');
  }
  await deleteAccount(user.id);
  clearSessionCookie(response);
  response.status(204).end();
}));

authRouter.get('/me', requireAuth, asyncRoute(async (request, response) => {
  response.json({ user: request.authUser });
}));
