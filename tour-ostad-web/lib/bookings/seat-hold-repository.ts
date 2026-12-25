import { Long, MongoServerError, ObjectId, type ClientSession, type Db, type Document } from 'mongodb';
import { COLLECTIONS } from '../db/collection-names';
import { ApiError } from '../server/api-envelope';
import { resolveHoldDurationMinutes } from '../settings/company-settings-shared';
import type { SeatHoldInput } from './seat-hold-validation';

const COMPANY_SETTINGS_KEY = 'primary';

function exact(value: unknown): number {
  if (value instanceof Long) return value.toNumber();
  if (typeof value === 'number') return value;
  throw new ApiError('SERVICE_ERROR', 'Stored booking amount is invalid.');
}

export function seatCount(participants: SeatHoldInput['participants']): number {
  return participants.adult + participants.child + participants.infant;
}

export function calculateSubtotal(participants: SeatHoldInput['participants'], prices: Record<string, number>): number {
  return participants.adult * prices.adult + participants.child * prices.child + participants.infant * prices.infant;
}

export function seatHoldExpiresAt(now: Date, durationMinutes: number): Date {
  return new Date(now.getTime() + durationMinutes * 60 * 1000);
}

async function existingResponse(db: Db, key: string, now: Date, session: ClientSession) {
  const hold = await db.collection(COLLECTIONS.seatHolds).findOne({ idempotencyKey: key }, { session });
  const booking = await db.collection(COLLECTIONS.bookings).findOne(
    hold ? { _id: hold.bookingId } : { idempotencyKey: key },
    { session },
  );
  if (!booking) return null;
  if (!hold) {
    const expiresAt = booking.holdExpiresAt as Date | null;
    if (!expiresAt) throw new ApiError('SERVICE_ERROR', 'Idempotent booking is missing hold expiry.');
    return response(booking, { expiresAt, status: expiresAt <= now ? 'Expired' : 'Active' }, now);
  }
  return response(booking, hold, now);
}

function response(booking: Document, hold: Document, now: Date) {
  const expiresAt = hold.expiresAt as Date;
  return {
    bookingId: (booking._id as ObjectId).toHexString(),
    reference: booking.reference as string,
    status: booking.status as string,
    hold: {
      status: expiresAt <= now && hold.status === 'Active' ? 'Expired' : (hold.status as string),
      expiresAt: expiresAt.toISOString(),
      secondsRemaining: Math.max(0, Math.ceil((expiresAt.getTime() - now.getTime()) / 1000)),
    },
    price: {
      subtotal: exact((booking.subtotal as Document).amount),
      discount: exact((booking.discount as Document).amount),
      serviceFee: exact((booking.serviceFee as Document).amount),
      total: exact((booking.total as Document).amount),
      currency: 'BDT',
    },
  };
}

export async function createSeatHold(db: Db, input: SeatHoldInput, idempotencyKey: string, now = new Date()) {
  const session = db.client.startSession();
  try {
    let result: ReturnType<typeof response> | null = null;
    await session.withTransaction(async () => {
      const replay = await existingResponse(db, idempotencyKey, now, session);
      if (replay) { result = replay; return; }
      const departureId = new ObjectId(input.departureId);
      const companySettings = await db.collection(COLLECTIONS.companySettings).findOne(
        { key: COMPANY_SETTINGS_KEY },
        { projection: { holdDurationMinutes: 1 }, session },
      );
      let holdDurationMinutes: number;
      try {
        holdDurationMinutes = resolveHoldDurationMinutes(companySettings?.holdDurationMinutes);
      } catch {
        throw new ApiError('SERVICE_ERROR', 'The configured seat hold duration is invalid.');
      }
      const departure = await db.collection(COLLECTIONS.departures).findOne({ _id: departureId }, { session });
      if (!departure || !['Published', 'Scheduled'].includes(departure.status as string)) {
        throw new ApiError('NOT_FOUND', 'Bookable departure not found.');
      }
      const opens = departure.bookingOpensAt as Date | null;
      const closes = departure.bookingClosesAt as Date | null;
      if ((opens && opens > now) || (closes && closes < now)) throw new ApiError('CONFLICT', 'Booking is not open for this departure.');
      const [holdTotal] = await db.collection(COLLECTIONS.seatHolds).aggregate([
        { $match: { departureId, status: 'Active', expiresAt: { $gt: now } } },
        { $group: { _id: null, seats: { $sum: '$seatCount' } } },
      ], { session }).toArray();
      const requested = seatCount(input.participants);
      const available = exact(departure.capacity) - exact(departure.confirmedSeats) - (holdTotal ? exact(holdTotal.seats) : 0);
      if (requested > available) throw new ApiError('CONFLICT', `Only ${Math.max(0, available)} seats remain for this departure.`);
      const tierDocs = await db.collection(COLLECTIONS.priceTiers).find({ departureId }, { session }).toArray();
      const prices = Object.fromEntries(tierDocs.map((tier) => [tier.participantType, exact((tier.amount as Document).amount)]));
      if (prices.adult === undefined || prices.child === undefined || prices.infant === undefined) throw new ApiError('SERVICE_ERROR', 'Departure prices are incomplete.');
      const subtotal = calculateSubtotal(input.participants, prices);
      const money = (amount: number) => ({ amount: Long.fromNumber(amount), currency: 'BDT' });
      const bookingId = new ObjectId();
      const expiresAt = seatHoldExpiresAt(now, holdDurationMinutes);
      const booking: Document = {
        _id: bookingId,
        reference: `TO-${now.getUTCFullYear()}-${bookingId.toHexString().slice(-8).toUpperCase()}`,
        userId: null,
        guestEmailNormalized: input.contact.email.toLowerCase(),
        packageId: departure.packageId,
        departureId,
        status: 'Pending',
        participantCounts: Object.fromEntries(Object.entries(input.participants).map(([key, value]) => [key, Long.fromNumber(value)])),
        contact: input.contact,
        subtotal: money(subtotal), discount: money(0), serviceFee: money(0), total: money(subtotal),
        couponId: null, confirmedAt: null, cancelledAt: null, completedAt: null,
        idempotencyKey, holdExpiresAt: expiresAt, createdAt: now, updatedAt: now,
      };
      const hold: Document = {
        _id: new ObjectId(), bookingId, departureId,
        participantCounts: booking.participantCounts,
        seatCount: Long.fromNumber(requested), status: 'Active', expiresAt,
        consumedAt: null, releasedAt: null, idempotencyKey, createdAt: now, updatedAt: now,
      };
      await db.collection(COLLECTIONS.departures).updateOne({ _id: departureId }, { $set: { updatedAt: now } }, { session });
      await db.collection(COLLECTIONS.bookings).insertOne(booking, { session });
      await db.collection(COLLECTIONS.seatHolds).insertOne(hold, { session });
      result = response(booking, hold, now);
    });
    if (!result) throw new ApiError('SERVICE_ERROR', 'Seat hold did not complete.');
    return result;
  } catch (error) {
    if (error instanceof MongoServerError && error.code === 11000) {
      const hold = await db.collection(COLLECTIONS.seatHolds).findOne({ idempotencyKey });
      const booking = await db.collection(COLLECTIONS.bookings).findOne(
        hold ? { _id: hold.bookingId } : { idempotencyKey },
      );
      if (booking) {
        const fallback = hold ?? { expiresAt: booking.holdExpiresAt, status: 'Expired' };
        return response(booking, fallback, now);
      }
    }
    throw error;
  } finally { await session.endSession(); }
}
