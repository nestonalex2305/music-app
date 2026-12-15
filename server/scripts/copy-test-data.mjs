// Copies the local test accounts, their orchestra and its enquiries to another database,
// such as the live one. With --remove, deletes them from that database again.
//
//   node server/scripts/copy-test-data.mjs
//   node server/scripts/copy-test-data.mjs --remove
//
// It asks for the target connection string and the new password, so neither is stored.
import { randomBytes, scryptSync } from 'node:crypto';
import { readFileSync } from 'node:fs';
import { createInterface } from 'node:readline';
import { Writable } from 'node:stream';
import { PrismaClient } from '@prisma/client';

const EMAILS = ['admin', 'orchestra', 'customer', 'arun', 'priya', 'joseph', 'fathima'].map((name) => `${name}@softwave.test`);

/** Asks questions on the terminal. A hidden answer is not shown while it is typed. */
function prompter() {
  let muted = false;
  const output = new Writable({
    write(chunk, encoding, done) {
      if (!muted) process.stdout.write(chunk, encoding);
      done();
    },
  });
  const reader = createInterface({ input: process.stdin, output, terminal: Boolean(process.stdin.isTTY) });
  const lines = reader[Symbol.asyncIterator]();
  return {
    async ask(question, hidden = false) {
      process.stdout.write(question);
      muted = hidden;
      const { value } = await lines.next();
      muted = false;
      if (hidden) process.stdout.write('\n');
      return (value ?? '').trim();
    },
    close: () => reader.close(),
  };
}

const where = (url) => `${url.hostname}:${url.port || 5432}${url.pathname}`;

function localUrl() {
  const env = readFileSync(new URL('../.env', import.meta.url), 'utf8');
  const match = env.match(/^DATABASE_URL="?([^"\r\n]+)/m);
  if (!match) throw new Error('server/.env has no DATABASE_URL.');
  return new URL(match[1]);
}

async function targetUrl(prompt, source) {
  const typed = await prompt.ask('Paste the target DATABASE_URL (nothing is shown), then press Enter: ', true);
  let url;
  try {
    url = new URL(typed.replace(/^["']|["']$/g, ''));
  } catch {
    throw new Error('That is not a database connection string.');
  }
  if (!/^postgres(ql)?:$/.test(url.protocol)) throw new Error('That is not a PostgreSQL connection string.');
  if (where(url) === where(source)) throw new Error('That is your local database. Paste the live one.');
  url.searchParams.set('schema', 'music');
  return url;
}

function hashPassword(password) {
  // The same format as src/modules/auth/auth.ts.
  const salt = randomBytes(16).toString('base64url');
  return `scrypt$${salt}$${scryptSync(password, salt, 64).toString('base64url')}`;
}

/** Everything to copy, read from the local database. */
async function read(db) {
  const users = await db.user.findMany({ where: { email: { in: EMAILS } }, include: { roleGrants: true } });
  const ids = users.map((user) => user.id);
  const orchestras = await db.orchestraProfile.findMany({
    where: { members: { some: { userId: { in: ids }, role: 'OWNER' } } },
    include: { members: true, availabilitySlots: true, servicePackages: true },
  });
  const bookings = await db.bookingRequest.findMany({
    where: { customerId: { in: ids }, orchestraProfileId: { in: orchestras.map((item) => item.id) } },
    include: { quotes: true, history: true },
  });
  return { users, orchestras, bookings };
}

async function copy(db, { users, orchestras, bookings }, password) {
  const existing = await db.user.findMany({ where: { email: { in: EMAILS } }, select: { email: true } });
  if (existing.length) {
    throw new Error(`Already there: ${existing.map((user) => user.email).join(', ')}. Run with --remove first.`);
  }
  const ids = new Set(users.map((user) => user.id));
  const bookingIds = new Set(bookings.map((booking) => booking.id));

  await db.$transaction(async (tx) => {
    for (const { roleGrants, ...user } of users) {
      await tx.user.create({
        data: {
          ...user,
          passwordHash: hashPassword(password),
          // Booking emails only go to confirmed addresses, and these ones do not exist.
          emailVerifiedAt: null,
          // Admin is granted by ADMIN_EMAILS on the server, never by this copy.
          roleGrants: { create: roleGrants.filter((grant) => grant.role !== 'ADMIN').map(({ role }) => ({ role })) },
        },
      });
    }
    for (const { members, availabilitySlots, servicePackages, ...orchestra } of orchestras) {
      await tx.orchestraProfile.create({ data: orchestra });
      await tx.orchestraMember.createMany({
        data: members.filter((member) => ids.has(member.userId)).map((member) => ({ ...member, artistProfileId: null })),
      });
      await tx.servicePackage.createMany({ data: servicePackages });
      for (const slot of availabilitySlots.filter((item) => !item.bookingRequestId)) await tx.availabilitySlot.create({ data: slot });
    }
    for (const { quotes, history, ...booking } of bookings) {
      await tx.bookingRequest.create({ data: booking });
      await tx.bookingQuote.createMany({ data: quotes.filter((quote) => ids.has(quote.createdById)) });
      await tx.bookingStatusEvent.createMany({ data: history.filter((event) => ids.has(event.actorUserId)) });
    }
    const booked = orchestras.flatMap((item) => item.availabilitySlots).filter((slot) => bookingIds.has(slot.bookingRequestId));
    for (const slot of booked) await tx.availabilitySlot.create({ data: slot });
  }, { maxWait: 20_000, timeout: 120_000 });
}

/** Finds what --remove would delete, including anything done with these accounts since the copy. */
async function findRemovable(db) {
  const users = await db.user.findMany({ where: { email: { in: EMAILS } }, select: { id: true, email: true } });
  const ids = users.map((user) => user.id);
  const orchestras = await db.orchestraProfile.findMany({
    where: { members: { some: { userId: { in: ids }, role: 'OWNER' } } },
    select: { id: true, displayName: true },
  });
  const bookings = await db.bookingRequest.findMany({
    where: { OR: [{ customerId: { in: ids } }, { orchestraProfileId: { in: orchestras.map((item) => item.id) } }] },
    select: { id: true, customer: { select: { email: true } } },
  });
  return { users, orchestras, bookings };
}

async function remove(db, { users, orchestras, bookings }) {
  const ids = users.map((user) => user.id);
  await db.$transaction([
    db.bookingRequest.deleteMany({ where: { id: { in: bookings.map((booking) => booking.id) } } }),
    db.orchestraProfile.deleteMany({ where: { id: { in: orchestras.map((item) => item.id) } } }),
    db.user.deleteMany({ where: { id: { in: ids } } }),
  ]);
}

const removing = process.argv.includes('--remove');
const prompt = prompter();
let source;
let target;
try {
  const local = localUrl();
  const url = await targetUrl(prompt, local);
  target = new PrismaClient({ datasources: { db: { url: url.href } } });
  console.log(`\nTarget database: ${where(url)}`);

  if (removing) {
    const found = await findRemovable(target);
    const visitors = found.bookings.filter((booking) => !EMAILS.includes(booking.customer.email)).length;
    console.log(`Will delete ${found.users.length} accounts, ${found.orchestras.length} orchestras and ${found.bookings.length} enquiries.`);
    if (visitors) console.log(`${visitors} of those enquiries came from other people, not from the test accounts.`);
    if (await prompt.ask('Type "remove" to continue: ') !== 'remove') throw new Error('Nothing was changed.');
    await remove(target, found);
    console.log('Removed.');
  } else {
    source = new PrismaClient({ datasources: { db: { url: local.href } } });
    const data = await read(source);
    console.log(`Will add ${data.users.length} accounts, ${data.orchestras.length} orchestras and ${data.bookings.length} enquiries.`);
    console.log(`Public orchestra pages: ${data.orchestras.filter((item) => item.isPublished).map((item) => item.displayName).join(', ') || 'none'}`);
    const password = await prompt.ask('\nNew password for these accounts, at least 12 characters (nothing is shown): ', true);
    if (password.length < 12) throw new Error('The password needs at least 12 characters. Nothing was changed.');
    if (await prompt.ask('Type the password again: ', true) !== password) throw new Error('The passwords differ. Nothing was changed.');
    if (await prompt.ask('Type "copy" to continue: ') !== 'copy') throw new Error('Nothing was changed.');
    await copy(target, data, password);
    console.log(`Copied. Sign in with any of:\n  ${data.users.map((user) => user.email).join('\n  ')}`);
  }
} catch (error) {
  // Prisma errors can quote the connection string, so only the last line of the message is shown.
  console.error(`\nStopped: ${String(error.message).trim().split('\n').pop()}`);
  process.exitCode = 1;
} finally {
  prompt.close();
  await source?.$disconnect();
  await target?.$disconnect();
}
