import { Prisma, type BookingStatus } from '@prisma/client';
import { Router } from 'express';
import { asyncRoute, dateOnly, HttpError, objectBody, optionalText, positiveInteger, requiredText } from '../../lib/http.js';
import { prisma } from '../../lib/prisma.js';
import { sampleMembers } from '../../lib/samples.js';
import { isGuestEmail, requireAuth } from '../auth/auth.js';
import { notifyCustomer, notifyPerformer } from './notifications.js';

export const bookingRouter = Router();
const UUID_PATTERN = /^[0-9a-f]{8}-[0-9a-f]{4}-[1-8][0-9a-f]{3}-[89ab][0-9a-f]{3}-[0-9a-f]{12}$/i;

bookingRouter.param('id', (_request, _response, next, id) => {
  if (!UUID_PATTERN.test(id)) {
    next(new HttpError(400, 'Booking or orchestra ID must be a valid UUID.'));
    return;
  }
  next();
});

bookingRouter.param('quoteId', (_request, _response, next, id) => {
  if (!UUID_PATTERN.test(id)) {
    next(new HttpError(400, 'Quote ID must be a valid UUID.'));
    return;
  }
  next();
});

function currentUserId(request: Express.Request): string {
  if (!request.authUser) throw new HttpError(401, 'Sign in to continue.');
  return request.authUser.id;
}

async function assertCanManage(userId: string, orchestraProfileId: string): Promise<void> {
  const member = await prisma.orchestraMember.findUnique({
    where: { userId_orchestraProfileId: { userId, orchestraProfileId } },
  });
  if (!member || !['OWNER', 'MANAGER'].includes(member.role)) {
    throw new HttpError(404, 'Orchestra not found.');
  }
}

// A hidden orchestra cannot move a booking forward. Cancelling and declining stay open.
async function assertNotHidden(orchestraProfileId: string): Promise<void> {
  const orchestra = await prisma.orchestraProfile.findUnique({ where: { id: orchestraProfileId }, select: { hiddenAt: true } });
  if (!orchestra || orchestra.hiddenAt) throw new HttpError(409, 'This orchestra is hidden by Softwave, so the booking cannot go further.');
}

async function loadAccessibleBooking(userId: string, bookingId: string) {
  const booking = await prisma.bookingRequest.findUnique({
    where: { id: bookingId },
    include: {
      customer: { select: { id: true, displayName: true, email: true } },
      orchestraProfile: true,
      quotes: { include: { createdBy: { select: { displayName: true } } }, orderBy: { revision: 'desc' } },
      history: { include: { actor: { select: { displayName: true } } }, orderBy: { createdAt: 'asc' } },
    },
  });
  if (!booking) throw new HttpError(404, 'Booking request not found.');
  const member = await prisma.orchestraMember.findUnique({
    where: { userId_orchestraProfileId: { userId, orchestraProfileId: booking.orchestraProfileId } },
    select: { role: true },
  });
  const canManage = member && ['OWNER', 'MANAGER'].includes(member.role);
  if (booking.customerId !== userId && !canManage) throw new HttpError(404, 'Booking request not found.');
  return booking;
}

bookingRouter.get('/bookings', requireAuth, asyncRoute(async (request, response) => {
  const userId = currentUserId(request);
  const bookings = await prisma.bookingRequest.findMany({
    where: {
      OR: [
        { customerId: userId },
        { orchestraProfile: { members: { some: { userId, role: { in: ['OWNER', 'MANAGER'] } } } } },
      ],
    },
    include: {
      customer: { select: { id: true, displayName: true, email: true } },
      orchestraProfile: { select: { id: true, displayName: true, city: true } },
      quotes: { include: { createdBy: { select: { displayName: true } } }, orderBy: { revision: 'desc' } },
      history: { include: { actor: { select: { displayName: true } } }, orderBy: { createdAt: 'asc' } },
    },
    orderBy: { createdAt: 'desc' },
  });
  response.json({ bookings });
}));

bookingRouter.post('/orchestras/:id/booking-requests', requireAuth, asyncRoute(async (request, response) => {
  const customerId = currentUserId(request);
  if (isGuestEmail(request.authUser!.email)) {
    throw new HttpError(403, 'Create an account or sign in to send a booking enquiry.');
  }
  const orchestra = await prisma.orchestraProfile.findFirst({
    where: { id: request.params.id, isPublished: true, hiddenAt: null },
    select: { id: true, members: sampleMembers },
  });
  if (!orchestra) throw new HttpError(404, 'Orchestra not found.');
  if (orchestra.members.length) throw new HttpError(409, 'This is a sample profile, so it cannot be booked.');
  const member = await prisma.orchestraMember.findUnique({
    where: { userId_orchestraProfileId: { userId: customerId, orchestraProfileId: orchestra.id } },
  });
  if (member) throw new HttpError(400, 'Orchestra members cannot book their own organisation.');

  const body = objectBody(request.body);
  const eventDate = dateOnly(body.eventDate, 'Event date');
  const today = new Date();
  today.setUTCHours(0, 0, 0, 0);
  if (eventDate < today) throw new HttpError(400, 'Event date must be today or later.');
  const eventType = requiredText(body, 'eventType', 'Event type', 80);
  const city = requiredText(body, 'city', 'Event city', 120);
  const contactName = requiredText(body, 'contactName', 'Contact name', 120);
  const customerPhone = requiredText(body, 'customerPhone', 'Contact phone', 40);
  const guestCount = positiveInteger(body.guestCount, 'Guest count');
  const musicPreference = optionalText(body, 'musicPreference', 'Music preference', 300);
  const notes = optionalText(body, 'notes', 'Event notes', 3000);
  const durationMinutes = body.durationMinutes === undefined || body.durationMinutes === null
    ? null
    : positiveInteger(body.durationMinutes, 'Performance duration', 1440);
  const budgetMinor = body.budgetMinor === undefined || body.budgetMinor === null
    ? null
    : positiveInteger(body.budgetMinor, 'Budget', 2_000_000_000);

  const unavailable = await prisma.availabilitySlot.findUnique({
    where: { orchestraProfileId_date: { orchestraProfileId: orchestra.id, date: eventDate } },
    select: { id: true },
  });
  if (unavailable) throw new HttpError(409, 'The orchestra is unavailable on that date.');

  const booking = await prisma.$transaction(async (transaction) => {
    const created = await transaction.bookingRequest.create({
      data: {
        customerId,
        orchestraProfileId: orchestra.id,
        contactName,
        customerPhone,
        eventType,
        eventDate,
        city,
        guestCount,
        musicPreference,
        notes,
        durationMinutes,
        budgetMinor,
        history: { create: { actorUserId: customerId, status: 'ENQUIRY_RECEIVED' } },
      },
    });
    return created;
  });
  notifyPerformer(booking.id, customerId, 'New booking enquiry', 'You have a new booking enquiry.');
  response.status(201).json({ booking: await loadAccessibleBooking(customerId, booking.id) });
}));

bookingRouter.get('/orchestras/:id/availability', asyncRoute(async (request, response) => {
  const orchestra = await prisma.orchestraProfile.findFirst({
    where: { id: request.params.id, isPublished: true, hiddenAt: null },
    select: { id: true },
  });
  if (!orchestra) throw new HttpError(404, 'Orchestra not found.');
  const from = request.query.from === undefined ? undefined : dateOnly(request.query.from, 'Start date');
  const to = request.query.to === undefined ? undefined : dateOnly(request.query.to, 'End date');
  if (from && to && from > to) throw new HttpError(400, 'Start date must be on or before end date.');
  const slots = await prisma.availabilitySlot.findMany({
    where: {
      orchestraProfileId: orchestra.id,
      ...(from || to ? { date: { ...(from ? { gte: from } : {}), ...(to ? { lte: to } : {}) } } : {}),
    },
    select: { date: true, kind: true },
    orderBy: { date: 'asc' },
  });
  response.json({ slots });
}));

bookingRouter.post('/orchestras/:id/availability', requireAuth, asyncRoute(async (request, response) => {
  const userId = currentUserId(request);
  await assertCanManage(userId, request.params.id);
  const body = objectBody(request.body);
  const date = dateOnly(body.date, 'Unavailable date');
  const reason = optionalText(body, 'reason', 'Reason', 500);
  const activeBooking = await prisma.bookingRequest.findFirst({
    where: {
      orchestraProfileId: request.params.id,
      eventDate: date,
      status: { in: ['AWAITING_CONFIRMATION', 'CONFIRMED'] },
    },
    select: { id: true },
  });
  if (activeBooking) throw new HttpError(409, 'An accepted or confirmed booking already uses that date.');

  try {
    const slot = await prisma.availabilitySlot.create({
      data: { orchestraProfileId: request.params.id, date, kind: 'UNAVAILABLE', reason },
    });
    response.status(201).json({ slot });
  } catch (error) {
    if (error instanceof Prisma.PrismaClientKnownRequestError && error.code === 'P2002') {
      throw new HttpError(409, 'Availability is already set for that date.');
    }
    throw error;
  }
}));

bookingRouter.delete('/orchestras/:id/availability/:date', requireAuth, asyncRoute(async (request, response) => {
  const userId = currentUserId(request);
  await assertCanManage(userId, request.params.id);
  const date = dateOnly(request.params.date, 'Unavailable date');
  await prisma.availabilitySlot.deleteMany({
    where: { orchestraProfileId: request.params.id, date, kind: 'UNAVAILABLE' },
  });
  response.status(204).end();
}));

bookingRouter.post('/bookings/:id/quotes', requireAuth, asyncRoute(async (request, response) => {
  const userId = currentUserId(request);
  const booking = await loadAccessibleBooking(userId, request.params.id);
  await assertCanManage(userId, booking.orchestraProfileId);
  await assertNotHidden(booking.orchestraProfileId);
  if (!['ENQUIRY_RECEIVED', 'MORE_DETAILS_REQUESTED', 'QUOTE_SENT', 'CHANGES_REQUESTED'].includes(booking.status)) {
    throw new HttpError(409, 'A quote cannot be sent at this booking stage.');
  }
  const body = objectBody(request.body);
  const amountMinor = positiveInteger(body.amountMinor, 'Quote amount', 2_000_000_000);
  const inclusions = requiredText(body, 'inclusions', 'Inclusions', 3000);
  const exclusions = optionalText(body, 'exclusions', 'Exclusions', 3000);
  const paymentTerms = optionalText(body, 'paymentTerms', 'Payment terms', 2000);
  const cancellationTerms = optionalText(body, 'cancellationTerms', 'Cancellation terms', 2000);

  try {
    const quote = await prisma.$transaction(async (transaction) => {
      const current = await transaction.bookingRequest.findUniqueOrThrow({ where: { id: booking.id } });
      if (!['ENQUIRY_RECEIVED', 'MORE_DETAILS_REQUESTED', 'QUOTE_SENT', 'CHANGES_REQUESTED'].includes(current.status)) {
        throw new HttpError(409, 'A quote cannot be sent at this booking stage.');
      }
      const latest = await transaction.bookingQuote.findFirst({
        where: { bookingRequestId: booking.id },
        orderBy: { revision: 'desc' },
        select: { revision: true },
      });
      await transaction.bookingQuote.updateMany({
        where: { bookingRequestId: booking.id, status: 'SENT' },
        data: { status: 'REPLACED' },
      });
      const created = await transaction.bookingQuote.create({
        data: {
          bookingRequestId: booking.id,
          createdById: userId,
          revision: (latest?.revision ?? 0) + 1,
          amountMinor,
          inclusions,
          exclusions,
          paymentTerms,
          cancellationTerms,
        },
        include: { createdBy: { select: { displayName: true } } },
      });
      await transaction.bookingRequest.update({
        where: { id: booking.id },
        data: {
          status: 'QUOTE_SENT',
          history: { create: { actorUserId: userId, status: 'QUOTE_SENT', note: `Quote revision ${created.revision} sent.` } },
        },
      });
      return created;
    }, { isolationLevel: Prisma.TransactionIsolationLevel.Serializable });
    notifyCustomer(booking.id, userId, 'You have a quote', 'The performer sent you a quote.');
    response.status(201).json({ quote });
  } catch (error) {
    if (error instanceof Prisma.PrismaClientKnownRequestError && ['P2002', 'P2034'].includes(error.code)) {
      throw new HttpError(409, 'Another quote revision was created at the same time. Reload and try again.');
    }
    throw error;
  }
}));

bookingRouter.post('/bookings/:id/quotes/:quoteId/accept', requireAuth, asyncRoute(async (request, response) => {
  const userId = currentUserId(request);
  const booking = await loadAccessibleBooking(userId, request.params.id);
  if (booking.customerId !== userId) throw new HttpError(404, 'Booking request not found.');
  await assertNotHidden(booking.orchestraProfileId);

  try {
    const result = await prisma.$transaction(async (transaction) => {
      const current = await transaction.bookingRequest.findUniqueOrThrow({ where: { id: booking.id } });
      const quote = await transaction.bookingQuote.findFirst({
        where: { id: request.params.quoteId, bookingRequestId: booking.id, status: 'SENT' },
      });
      if (!quote || current.status !== 'QUOTE_SENT') throw new HttpError(409, 'This quote is no longer available to accept.');
      const acceptedQuote = await transaction.bookingQuote.update({
        where: { id: quote.id },
        data: { status: 'ACCEPTED' },
        include: { createdBy: { select: { displayName: true } } },
      });
      const updated = await transaction.bookingRequest.update({
        where: { id: booking.id },
        data: {
          status: 'AWAITING_CONFIRMATION',
          history: {
            create: {
              actorUserId: userId,
              status: 'AWAITING_CONFIRMATION',
              note: `Quote revision ${quote.revision} accepted; performer confirmation is still required.`,
            },
          },
        },
      });
      return { quote: acceptedQuote, booking: updated };
    }, { isolationLevel: Prisma.TransactionIsolationLevel.Serializable });
    notifyPerformer(booking.id, userId, 'Quote accepted', 'The customer accepted your quote. Confirm the date to complete the booking.');
    response.json({ quote: result.quote, booking: await loadAccessibleBooking(userId, result.booking.id) });
  } catch (error) {
    if (error instanceof Prisma.PrismaClientKnownRequestError && error.code === 'P2034') {
      throw new HttpError(409, 'The quote changed while you were accepting it. Reload and try again.');
    }
    throw error;
  }
}));

bookingRouter.post('/bookings/:id/confirm', requireAuth, asyncRoute(async (request, response) => {
  const userId = currentUserId(request);
  const booking = await loadAccessibleBooking(userId, request.params.id);
  await assertCanManage(userId, booking.orchestraProfileId);
  await assertNotHidden(booking.orchestraProfileId);
  if (booking.status !== 'AWAITING_CONFIRMATION' || !booking.quotes.some((quote) => quote.status === 'ACCEPTED')) {
    throw new HttpError(409, 'Only a customer-accepted quote can be confirmed.');
  }

  try {
    const confirmed = await prisma.$transaction(async (transaction) => {
      const current = await transaction.bookingRequest.findUniqueOrThrow({ where: { id: booking.id } });
      if (current.status !== 'AWAITING_CONFIRMATION') throw new HttpError(409, 'Booking is no longer awaiting confirmation.');
      const slot = await transaction.availabilitySlot.findUnique({
        where: { orchestraProfileId_date: { orchestraProfileId: booking.orchestraProfileId, date: booking.eventDate } },
      });
      if (slot) throw new HttpError(409, 'The event date is no longer available.');
      const hasAcceptedQuote = await transaction.bookingQuote.findFirst({
        where: { bookingRequestId: booking.id, status: 'ACCEPTED' },
        select: { id: true },
      });
      if (!hasAcceptedQuote) throw new HttpError(409, 'An accepted quote is required to confirm this booking.');
      const updated = await transaction.bookingRequest.update({
        where: { id: booking.id },
        data: {
          status: 'CONFIRMED',
          history: { create: { actorUserId: userId, status: 'CONFIRMED', note: 'Performer confirmed the booking date.' } },
        },
      });
      await transaction.availabilitySlot.create({
        data: {
          orchestraProfileId: booking.orchestraProfileId,
          bookingRequestId: booking.id,
          date: booking.eventDate,
          kind: 'CONFIRMED_BOOKING',
        },
      });
      return updated;
    }, { isolationLevel: Prisma.TransactionIsolationLevel.Serializable });
    notifyCustomer(booking.id, userId, 'Booking confirmed', 'The performer confirmed your booking.');
    response.json({ booking: await loadAccessibleBooking(userId, confirmed.id) });
  } catch (error) {
    if (error instanceof Prisma.PrismaClientKnownRequestError && ['P2002', 'P2034'].includes(error.code)) {
      throw new HttpError(409, 'The event date was confirmed or changed by another request. Reload availability.');
    }
    throw error;
  }
}));

const OPEN_STATUSES: BookingStatus[] = [
  'ENQUIRY_RECEIVED', 'MORE_DETAILS_REQUESTED', 'QUOTE_SENT', 'CHANGES_REQUESTED', 'AWAITING_CONFIRMATION',
];

// Moves a booking to a new status only if it is still in an allowed one, and records who did it.
async function changeStatus(
  bookingId: string,
  actorUserId: string,
  from: BookingStatus[],
  to: BookingStatus,
  note: string,
  alsoRun?: (transaction: Prisma.TransactionClient) => Promise<unknown>,
): Promise<void> {
  try {
    await prisma.$transaction(async (transaction) => {
      const current = await transaction.bookingRequest.findUniqueOrThrow({ where: { id: bookingId } });
      if (!from.includes(current.status)) {
        throw new HttpError(409, 'This action is not available at the current booking stage.');
      }
      await transaction.bookingRequest.update({
        where: { id: bookingId },
        data: { status: to, history: { create: { actorUserId, status: to, note } } },
      });
      await alsoRun?.(transaction);
    }, { isolationLevel: Prisma.TransactionIsolationLevel.Serializable });
  } catch (error) {
    if (error instanceof Prisma.PrismaClientKnownRequestError && error.code === 'P2034') {
      throw new HttpError(409, 'The booking changed in another request. Reload and try again.');
    }
    throw error;
  }
}

const withdrawOpenQuotes = (bookingId: string) => (transaction: Prisma.TransactionClient) =>
  transaction.bookingQuote.updateMany({
    where: { bookingRequestId: bookingId, status: 'SENT' },
    data: { status: 'WITHDRAWN' },
  });

bookingRouter.post('/bookings/:id/request-details', requireAuth, asyncRoute(async (request, response) => {
  const userId = currentUserId(request);
  const booking = await loadAccessibleBooking(userId, request.params.id);
  await assertCanManage(userId, booking.orchestraProfileId);
  const note = requiredText(objectBody(request.body), 'note', 'Message', 1000);
  await changeStatus(booking.id, userId, ['ENQUIRY_RECEIVED'], 'MORE_DETAILS_REQUESTED', note);
  notifyCustomer(booking.id, userId, 'More details needed', 'The performer asked for more details.');
  response.json({ booking: await loadAccessibleBooking(userId, booking.id) });
}));

bookingRouter.post('/bookings/:id/details', requireAuth, asyncRoute(async (request, response) => {
  const userId = currentUserId(request);
  const booking = await loadAccessibleBooking(userId, request.params.id);
  if (booking.customerId !== userId) throw new HttpError(404, 'Booking request not found.');
  const note = requiredText(objectBody(request.body), 'note', 'Message', 1000);
  await changeStatus(booking.id, userId, ['MORE_DETAILS_REQUESTED'], 'ENQUIRY_RECEIVED', note);
  notifyPerformer(booking.id, userId, 'Details added', 'The customer sent the details you asked for.');
  response.json({ booking: await loadAccessibleBooking(userId, booking.id) });
}));

bookingRouter.post('/bookings/:id/request-changes', requireAuth, asyncRoute(async (request, response) => {
  const userId = currentUserId(request);
  const booking = await loadAccessibleBooking(userId, request.params.id);
  if (booking.customerId !== userId) throw new HttpError(404, 'Booking request not found.');
  const note = requiredText(objectBody(request.body), 'note', 'Message', 1000);
  await changeStatus(booking.id, userId, ['QUOTE_SENT'], 'CHANGES_REQUESTED', note);
  notifyPerformer(booking.id, userId, 'Quote changes requested', 'The customer asked for changes to your quote.');
  response.json({ booking: await loadAccessibleBooking(userId, booking.id) });
}));

// Customers can cancel at any live stage. Performers decline before confirmation and cancel after it.
bookingRouter.post('/bookings/:id/cancel', requireAuth, asyncRoute(async (request, response) => {
  const userId = currentUserId(request);
  const booking = await loadAccessibleBooking(userId, request.params.id);
  const isCustomer = booking.customerId === userId;
  if (!isCustomer) await assertCanManage(userId, booking.orchestraProfileId);
  const note = requiredText(objectBody(request.body), 'note', 'Cancellation reason', 1000);
  const from: BookingStatus[] = isCustomer ? [...OPEN_STATUSES, 'CONFIRMED'] : ['CONFIRMED'];
  await changeStatus(booking.id, userId, from, 'CANCELLED', note, async (transaction) => {
    await withdrawOpenQuotes(booking.id)(transaction);
    await transaction.availabilitySlot.deleteMany({ where: { bookingRequestId: booking.id } });
  });
  if (isCustomer) notifyPerformer(booking.id, userId, 'Booking cancelled', 'The customer cancelled this booking.');
  else notifyCustomer(booking.id, userId, 'Booking cancelled', 'The performer cancelled this booking.');
  response.json({ booking: await loadAccessibleBooking(userId, booking.id) });
}));

bookingRouter.post('/bookings/:id/complete', requireAuth, asyncRoute(async (request, response) => {
  const userId = currentUserId(request);
  const booking = await loadAccessibleBooking(userId, request.params.id);
  await assertCanManage(userId, booking.orchestraProfileId);
  if (booking.eventDate > new Date()) {
    throw new HttpError(409, 'An event cannot be marked completed before its date.');
  }
  await changeStatus(booking.id, userId, ['CONFIRMED'], 'EVENT_COMPLETED', 'Performer marked the event completed.');
  notifyCustomer(booking.id, userId, 'Event completed', 'The performer marked your event as completed.');
  response.json({ booking: await loadAccessibleBooking(userId, booking.id) });
}));

bookingRouter.post('/bookings/:id/decline', requireAuth, asyncRoute(async (request, response) => {
  const userId = currentUserId(request);
  const booking = await loadAccessibleBooking(userId, request.params.id);
  await assertCanManage(userId, booking.orchestraProfileId);
  await changeStatus(booking.id, userId, OPEN_STATUSES, 'DECLINED', '', withdrawOpenQuotes(booking.id));
  notifyCustomer(booking.id, userId, 'Enquiry declined', 'The performer declined your enquiry.');
  response.json({ booking: await loadAccessibleBooking(userId, booking.id) });
}));
