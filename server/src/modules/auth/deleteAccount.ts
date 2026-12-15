import { Prisma, type BookingStatus } from '@prisma/client';
import { HttpError } from '../../lib/http.js';
import { prisma } from '../../lib/prisma.js';
import { removeFolder } from '../../lib/storage.js';

// Bookings in these states are finished, so nobody is waiting on the account.
const FINISHED: BookingStatus[] = ['DECLINED', 'CANCELLED', 'EVENT_COMPLETED'];

/**
 * Removes an account and what belongs to it. Finished bookings stay, because they are also
 * the other side's record, but the person's details are taken out of them.
 */
export async function deleteAccount(userId: string): Promise<void> {
  const folders = await prisma.$transaction(async (tx) => {
    // Orchestras with no other owner go with the account.
    const orchestras = await tx.orchestraProfile.findMany({
      where: {
        members: { some: { userId, role: 'OWNER' }, none: { userId: { not: userId }, role: 'OWNER' } },
      },
      select: { id: true, _count: { select: { bookingRequests: true } } },
    });
    const orchestraIds = orchestras.map((orchestra) => orchestra.id);
    const open = await tx.bookingRequest.count({
      where: { status: { notIn: FINISHED }, OR: [{ customerId: userId }, { orchestraProfileId: { in: orchestraIds } }] },
    });
    if (open) {
      throw new HttpError(409, `You have ${open} booking${open === 1 ? '' : 's'} still open. Cancel or decline ${open === 1 ? 'it' : 'them'} first, then delete your account.`);
    }

    const artists = await tx.artistProfile.findMany({ where: { ownerId: userId }, select: { id: true } });
    await tx.artistProfile.deleteMany({ where: { ownerId: userId } });

    for (const { id, _count } of orchestras) {
      if (!_count.bookingRequests) {
        await tx.orchestraProfile.delete({ where: { id } });
        continue;
      }
      await tx.performance.deleteMany({ where: { orchestraProfileId: id } });
      await tx.servicePackage.deleteMany({ where: { orchestraProfileId: id } });
      await tx.availabilitySlot.deleteMany({ where: { orchestraProfileId: id, bookingRequestId: null } });
      await tx.orchestraProfile.update({
        where: { id },
        data: {
          slug: `deleted-${id}`, displayName: 'Deleted orchestra', headline: '', bio: '', imageUrl: '', coverUrl: '',
          city: '', travelArea: '', genres: [], languages: [], ensembleSize: '', startingPriceMinor: null, isPublished: false,
        },
      });
    }

    await tx.bookingRequest.updateMany({
      where: { customerId: userId },
      data: { contactName: 'Deleted account', customerPhone: '', musicPreference: '', notes: '' },
    });
    await tx.bookingStatusEvent.updateMany({ where: { actorUserId: userId }, data: { note: '' } });

    const kept = await tx.user.findUniqueOrThrow({
      where: { id: userId },
      select: { _count: { select: { bookingRequests: true, sentQuotes: true, bookingStatusEvents: true } } },
    });
    if (!Object.values(kept._count).some(Boolean)) {
      await tx.user.delete({ where: { id: userId } });
    } else {
      // Past bookings still point at this row, so it stays as an empty shell that cannot sign in.
      const where = { userId };
      await tx.session.deleteMany({ where });
      await tx.emailToken.deleteMany({ where });
      await tx.roleGrant.deleteMany({ where });
      await tx.orchestraMember.deleteMany({ where });
      await tx.artistFollower.deleteMany({ where });
      await tx.orchestraFollower.deleteMany({ where });
      await tx.orchestraShortlist.deleteMany({ where });
      await tx.savedTrack.deleteMany({ where });
      await tx.contentReport.deleteMany({ where: { reporterId: userId } });
      await tx.user.update({
        where: { id: userId },
        data: {
          email: `deleted-${userId}@deleted.softwave.invalid`,
          displayName: 'Deleted account',
          passwordHash: 'deleted',
          emailVerifiedAt: null,
        },
      });
    }

    return [...artists.map(({ id }) => `artist/${id}`), ...orchestraIds.map((id) => `orchestra/${id}`)];
  }, { isolationLevel: Prisma.TransactionIsolationLevel.Serializable });

  // After the database, so a failed deletion never leaves pages pointing at missing files.
  await Promise.all(folders.map(removeFolder));
}
