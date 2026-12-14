import { Long, ObjectId, type Db, type Document } from 'mongodb';
import { COLLECTIONS } from '../db/collection-names';
import { ApiError } from '../server/api-envelope';
import {
  guestLookupTokenHash,
  issueGuestLookupToken,
  verifyGuestLookupToken,
} from './guest-lookup-token';
import type { GuestLookupInput } from './guest-lookup-validation';

function integer(value: unknown): number {
  if (value instanceof Long) return value.toNumber();
  if (typeof value === 'number' && Number.isInteger(value)) return value;
  throw new ApiError('SERVICE_ERROR', 'Stored booking value is invalid.');
}

export function guestLookupFilter(input: GuestLookupInput): Document {
  return { reference: input.reference, guestEmailNormalized: input.email };
}

export async function lookupGuestBooking(
  db: Db,
  input: GuestLookupInput,
  secret: string,
  now = new Date(),
) {
  const booking = await db.collection(COLLECTIONS.bookings).findOne(guestLookupFilter(input));
  if (!booking) throw new ApiError('NOT_FOUND', 'Booking not found.');

  const [tour, departure, payment] = await Promise.all([
    db.collection(COLLECTIONS.packages).findOne({ _id: booking.packageId }),
    db.collection(COLLECTIONS.departures).findOne({ _id: booking.departureId }),
    db.collection(COLLECTIONS.payments).findOne(
      { bookingId: booking._id },
      { sort: { createdAt: -1 }, projection: { status: 1 } },
    ),
  ]);
  if (!tour || !departure) throw new ApiError('SERVICE_ERROR', 'Booking summary is incomplete.');

  const issued = issueGuestLookupToken(secret, (booking._id as ObjectId).toHexString(), now);
  await db.collection(COLLECTIONS.authTokens).insertOne({
    _id: new ObjectId(),
    userId: null,
    bookingId: booking._id,
    type: 'GuestLookup',
    tokenHash: guestLookupTokenHash(issued.token),
    expiresAt: issued.expiresAt,
    consumedAt: null,
    revokedAt: null,
    createdAt: now,
  });

  const counts = booking.participantCounts as Document;
  const total = booking.total as Document;
  return {
    accessToken: issued.token,
    expiresAt: issued.expiresAt.toISOString(),
    booking: {
      bookingId: (booking._id as ObjectId).toHexString(),
      reference: booking.reference as string,
      status: booking.status as string,
      paymentStatus: (payment?.status as string | undefined) ?? 'Pending',
      packageTitle: tour.title as string,
      departureDate: (departure.startDate as Date).toISOString(),
      participants: {
        adult: integer(counts.adult),
        child: integer(counts.child),
        infant: integer(counts.infant),
      },
      total: { amount: integer(total.amount), currency: 'BDT' as const },
    },
  };
}

export async function authorizeGuestLookupToken(
  db: Db,
  token: string,
  secret: string,
  now = new Date(),
) {
  const claims = verifyGuestLookupToken(secret, token, now);
  const record = await db.collection(COLLECTIONS.authTokens).findOne({
    bookingId: new ObjectId(claims.bookingId),
    type: 'GuestLookup',
    tokenHash: guestLookupTokenHash(token),
    expiresAt: { $gt: now },
    consumedAt: null,
    revokedAt: null,
  });
  if (!record) throw new ApiError('UNAUTHORIZED', 'Guest lookup token is invalid or expired.');
  return claims;
}
