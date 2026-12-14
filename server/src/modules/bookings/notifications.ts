import { env } from '../../config/env.js';
import { emailEnabled, inBackground, sendEmail } from '../../lib/email.js';
import { prisma } from '../../lib/prisma.js';

// Booking emails go only to confirmed addresses, and carry no free text typed by the other side.
async function notify(bookingId: string, actorId: string, side: 'customer' | 'performer', subject: string, message: string) {
  const booking = await prisma.bookingRequest.findUnique({
    where: { id: bookingId },
    include: {
      customer: true,
      orchestraProfile: { include: { members: { where: { role: { in: ['OWNER', 'MANAGER'] } }, include: { user: true } } } },
    },
  });
  if (!booking) return;
  const recipients = side === 'customer' ? [booking.customer] : booking.orchestraProfile.members.map((member) => member.user);
  await Promise.all(recipients
    .filter((user) => user.id !== actorId && user.emailVerifiedAt)
    .map((user) => sendEmail({
      to: user.email,
      subject,
      lines: [message, `${booking.orchestraProfile.displayName}, event on ${booking.eventDate.toISOString().slice(0, 10)}.`],
      link: { label: 'Open Softwave', url: env.appUrl },
    })));
}

export function notifyCustomer(bookingId: string, actorId: string, subject: string, message: string): void {
  if (emailEnabled()) inBackground(notify(bookingId, actorId, 'customer', subject, message));
}

export function notifyPerformer(bookingId: string, actorId: string, subject: string, message: string): void {
  if (emailEnabled()) inBackground(notify(bookingId, actorId, 'performer', subject, message));
}
