import { randomBytes } from 'node:crypto';
import { env } from '../../config/env.js';
import { emailEnabled, sendEmail } from '../../lib/email.js';
import { HttpError } from '../../lib/http.js';
import { prisma } from '../../lib/prisma.js';
import { hashSessionToken } from './auth.js';

type Purpose = 'verify' | 'reset';
type Recipient = { id: string; email: string };

const LIFETIME_MINUTES: Record<Purpose, number> = { verify: 48 * 60, reset: 60 };
const COOLDOWN_MS = 2 * 60 * 1000;

// Requests arriving together would all pass the cooldown check, so only one runs at a time.
const inFlight = new Set<string>();

// Returns nothing if a link was made moments ago, so one inbox cannot be flooded.
async function createLink(userId: string, purpose: Purpose): Promise<string | null> {
  const key = `${purpose}:${userId}`;
  if (inFlight.has(key)) return null;
  inFlight.add(key);
  try {
    return await replaceLink(userId, purpose);
  } finally {
    inFlight.delete(key);
  }
}

async function replaceLink(userId: string, purpose: Purpose): Promise<string | null> {
  const recent = await prisma.emailToken.findFirst({
    where: { userId, purpose, createdAt: { gt: new Date(Date.now() - COOLDOWN_MS) } },
    select: { id: true },
  });
  if (recent) return null;
  const token = randomBytes(32).toString('base64url');
  await prisma.$transaction([
    prisma.emailToken.deleteMany({ where: { userId, purpose } }),
    prisma.emailToken.create({
      data: {
        userId,
        purpose,
        tokenHash: hashSessionToken(token),
        expiresAt: new Date(Date.now() + LIFETIME_MINUTES[purpose] * 60 * 1000),
      },
    }),
  ]);
  // After "#", the token stays in the browser and out of server logs.
  return `${env.appUrl}#${purpose}=${token}`;
}

export async function sendVerification(user: Recipient): Promise<void> {
  if (!emailEnabled()) return;
  const url = await createLink(user.id, 'verify');
  if (!url) return;
  await sendEmail({
    to: user.email,
    subject: 'Confirm your email address',
    lines: [
      'Confirm this address to get booking updates from Softwave. The link works for 48 hours.',
      'If you did not create a Softwave account, ignore this email.',
    ],
    link: { label: 'Confirm email', url },
  });
}

export async function sendPasswordReset(user: Recipient): Promise<void> {
  const url = await createLink(user.id, 'reset');
  if (!url) return;
  await sendEmail({
    to: user.email,
    subject: 'Reset your Softwave password',
    lines: [
      'Use this link to choose a new password. It works once, for one hour.',
      'If you did not ask for this, ignore this email. Your password has not changed.',
    ],
    link: { label: 'Choose a new password', url },
  });
}

/** Uses up a link and returns whose it was. */
export async function redeemToken(token: string, purpose: Purpose): Promise<string> {
  const record = await prisma.emailToken.findUnique({ where: { tokenHash: hashSessionToken(token) } });
  const used = record && record.purpose === purpose && record.expiresAt > new Date()
    ? await prisma.emailToken.deleteMany({ where: { id: record.id } })
    : null;
  if (!record || !used?.count) throw new HttpError(400, 'This link has expired or was already used.');
  return record.userId;
}
