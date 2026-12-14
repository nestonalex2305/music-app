import { createHash, randomBytes, scrypt, timingSafeEqual } from 'node:crypto';
import type { Request, RequestHandler, Response } from 'express';
import { rateLimit } from 'express-rate-limit';
import { env } from '../../config/env.js';
import { asyncRoute } from '../../lib/http.js';
import { prisma } from '../../lib/prisma.js';

const SESSION_DAYS = 14;

export type AuthUser = {
  id: string;
  email: string;
  displayName: string;
  roles: string[];
  emailVerified: boolean;
};

export function publicUser(user: {
  id: string;
  email: string;
  displayName: string;
  emailVerifiedAt: Date | null;
  roleGrants: Array<{ role: string }>;
}): AuthUser {
  return {
    id: user.id,
    email: user.email,
    displayName: user.displayName,
    roles: user.roleGrants.map((grant) => grant.role),
    emailVerified: Boolean(user.emailVerifiedAt),
  };
}

// Guest accounts have a made-up address that cannot receive mail.
export function isGuestEmail(email: string): boolean {
  return email.endsWith('@guest.softwave.invalid');
}

declare global {
  namespace Express {
    interface Request {
      authUser?: AuthUser;
    }
  }
}

function scryptKey(password: string, salt: string): Promise<Buffer> {
  return new Promise((resolve, reject) => {
    scrypt(password, salt, 64, (error, key) => {
      if (error) reject(error);
      else resolve(key as Buffer);
    });
  });
}

export async function hashPassword(password: string): Promise<string> {
  const salt = randomBytes(16).toString('base64url');
  const key = await scryptKey(password, salt);
  return `scrypt$${salt}$${key.toString('base64url')}`;
}

export async function verifyPassword(password: string, encoded: string): Promise<boolean> {
  const [algorithm, salt, expected] = encoded.split('$');
  if (algorithm !== 'scrypt' || !salt || !expected) return false;
  const expectedKey = Buffer.from(expected, 'base64url');
  const actualKey = await scryptKey(password, salt);
  return expectedKey.length === actualKey.length && timingSafeEqual(expectedKey, actualKey);
}

export function hashSessionToken(token: string): string {
  return createHash('sha256').update(token).digest('hex');
}

export function sessionCookieToken(request: Request): string | undefined {
  const cookieHeader = request.headers.cookie;
  if (!cookieHeader) return undefined;
  const prefix = `${env.sessionCookieName}=`;
  const pair = cookieHeader.split(';').map((part) => part.trim()).find((part) => part.startsWith(prefix));
  const token = pair?.slice(prefix.length);
  return token && /^[A-Za-z0-9_-]{40,100}$/.test(token) ? token : undefined;
}

export function setSessionCookie(response: Response, token: string): void {
  const expiresAt = new Date(Date.now() + SESSION_DAYS * 24 * 60 * 60 * 1000);
  response.cookie(env.sessionCookieName, token, {
    httpOnly: true,
    secure: env.nodeEnv === 'production',
    sameSite: 'lax',
    path: '/api',
    expires: expiresAt,
  });
}

export function clearSessionCookie(response: Response): void {
  response.clearCookie(env.sessionCookieName, {
    httpOnly: true,
    secure: env.nodeEnv === 'production',
    sameSite: 'lax',
    path: '/api',
  });
}

export async function persistSession(
  userId: string,
  persist: (data: { userId: string; tokenHash: string; expiresAt: Date }) => Promise<unknown>,
): Promise<string> {
  const token = randomBytes(32).toString('base64url');
  const expiresAt = new Date(Date.now() + SESSION_DAYS * 24 * 60 * 60 * 1000);
  await persist({ userId, tokenHash: hashSessionToken(token), expiresAt });
  return token;
}

export async function createSession(userId: string, response: Response): Promise<void> {
  const token = await persistSession(userId, (data) => prisma.session.create({ data }));
  setSessionCookie(response, token);
}

export const requireAuth: RequestHandler = asyncRoute(async (request, response, next) => {
  const token = sessionCookieToken(request);
  if (!token) {
    response.status(401).json({ error: 'Sign in to continue.' });
    return;
  }

  const session = await prisma.session.findUnique({
    where: { tokenHash: hashSessionToken(token) },
    include: { user: { include: { roleGrants: true } } },
  });
  if (!session || session.expiresAt <= new Date()) {
    if (session) await prisma.session.delete({ where: { id: session.id } });
    clearSessionCookie(response);
    response.status(401).json({ error: 'Your session has expired. Sign in again.' });
    return;
  }

  request.authUser = publicUser(session.user);
  next();
});

// Guest accounts are created without any details, so cap how many one address can make.
export const guestRateLimit = rateLimit({
  windowMs: 60 * 60 * 1000,
  limit: 30,
  standardHeaders: true,
  legacyHeaders: false,
  message: { error: 'Too many new visitors from this network. Try again later.' },
});

// Kept apart from sign-in attempts: these routes can send mail or take a link from an email.
export const emailRateLimit = rateLimit({
  windowMs: 15 * 60 * 1000,
  limit: 10,
  standardHeaders: true,
  legacyHeaders: false,
  message: { error: 'Too many requests. Try again later.' },
});

export const authRateLimit = rateLimit({
  windowMs: 15 * 60 * 1000,
  limit: 10,
  standardHeaders: true,
  legacyHeaders: false,
  message: { error: 'Too many authentication attempts. Try again later.' },
});
