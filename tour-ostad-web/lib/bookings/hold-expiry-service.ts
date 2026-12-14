import { ObjectId, type Db, type Document } from 'mongodb';
import { COLLECTIONS } from '../db/collection-names';
import { ApiError } from '../server/api-envelope';

export function deriveHoldState(hold: { status: string; expiresAt: Date }, now: Date) {
  const expired = hold.expiresAt <= now;
  return {
    status: expired && hold.status === 'Active' ? 'Expired' : hold.status,
    expiresAt: hold.expiresAt.toISOString(),
    secondsRemaining: Math.max(0, Math.ceil((hold.expiresAt.getTime() - now.getTime()) / 1000)),
  };
}

export async function getBookingHoldState(db: Db, bookingId: string, idempotencyKey: string, now = new Date()) {
  if (!/^[a-f\d]{24}$/i.test(bookingId)) throw new ApiError('NOT_FOUND', 'Booking hold not found.');
  const _id = new ObjectId(bookingId);
  const booking = await db.collection(COLLECTIONS.bookings).findOne({ _id, idempotencyKey });
  if (!booking) throw new ApiError('NOT_FOUND', 'Booking hold not found.');
  let hold: Document | null = await db.collection(COLLECTIONS.seatHolds).findOne({ bookingId: _id });
  if (hold?.status === 'Active' && (hold.expiresAt as Date) <= now) {
    await db.collection(COLLECTIONS.seatHolds).updateOne(
      { _id: hold._id, status: 'Active', expiresAt: { $lte: now } },
      { $set: { status: 'Expired', updatedAt: now } },
    );
    hold = { ...hold, status: 'Expired', updatedAt: now };
  }
  if (!hold) {
    const expiresAt = booking.holdExpiresAt as Date | null;
    if (!expiresAt) throw new ApiError('NOT_FOUND', 'Booking hold not found.');
    hold = { status: expiresAt <= now ? 'Expired' : 'Active', expiresAt } as Document;
  }
  const currentHold = hold;
  return {
    bookingId,
    ...deriveHoldState(
      { status: currentHold.status as string, expiresAt: currentHold.expiresAt as Date },
      now,
    ),
  };
}

export async function expireStaleHoldsBatch(db: Db, now = new Date(), limit = 500): Promise<number> {
  const stale = await db.collection(COLLECTIONS.seatHolds)
    .find({ status: 'Active', expiresAt: { $lte: now } }, { projection: { _id: 1 } })
    .limit(Math.min(Math.max(limit, 1), 1000))
    .toArray();
  if (!stale.length) return 0;
  const result = await db.collection(COLLECTIONS.seatHolds).updateMany(
    { _id: { $in: stale.map((item) => item._id) }, status: 'Active', expiresAt: { $lte: now } },
    { $set: { status: 'Expired', updatedAt: now } },
  );
  return result.modifiedCount;
}
