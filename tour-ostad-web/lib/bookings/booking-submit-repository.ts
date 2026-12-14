import { Long, ObjectId, type Db, type Document } from 'mongodb';
import { COLLECTIONS } from '../db/collection-names';
import { ApiError } from '../server/api-envelope';
import { couponPolicy } from '../coupons/coupon-repository';
import { evaluateCoupon } from '../coupons/coupon-policy';
import { calculateSubtotal } from './seat-hold-repository';
import { validateParticipantCounts, type BookingSubmitInput } from './booking-submit-validation';

function exact(value: unknown): number {
  if (value instanceof Long) return value.toNumber();
  if (typeof value === 'number') return value;
  throw new ApiError('SERVICE_ERROR', 'Stored booking number is invalid.');
}

function result(booking: Document, participantCount: number) {
  return {
    bookingId: (booking._id as ObjectId).toHexString(),
    reference: booking.reference as string,
    status: booking.status as string,
    submittedAt: (booking.submittedAt as Date).toISOString(),
    participantCount,
    price: {
      subtotal: exact((booking.subtotal as Document).amount),
      discount: exact((booking.discount as Document).amount),
      serviceFee: exact((booking.serviceFee as Document).amount),
      total: exact((booking.total as Document).amount),
      currency: 'BDT',
    },
  };
}

export async function submitBooking(
  db: Db,
  bookingId: string,
  idempotencyKey: string,
  input: BookingSubmitInput,
  now = new Date(),
) {
  if (!/^[a-f\d]{24}$/i.test(bookingId)) throw new ApiError('NOT_FOUND', 'Booking not found.');
  const _id = new ObjectId(bookingId);
  const session = db.client.startSession();
  try {
    let submitted: ReturnType<typeof result> | undefined;
    await session.withTransaction(async () => {
      const bookings = db.collection(COLLECTIONS.bookings);
      const booking = await bookings.findOne({ _id, idempotencyKey }, { session });
      if (!booking) throw new ApiError('NOT_FOUND', 'Booking not found.');
      if (booking.submittedAt) {
        const count = await db.collection(COLLECTIONS.participants).countDocuments({ bookingId: _id }, { session });
        submitted = result(booking, count);
        return;
      }
      if (booking.status !== 'Pending') throw new ApiError('CONFLICT', 'Only pending bookings can be submitted.');
      const hold = await db.collection(COLLECTIONS.seatHolds).findOne({ bookingId: _id }, { session });
      if (!hold || hold.status !== 'Active' || (hold.expiresAt as Date) <= now) {
        if (hold?.status === 'Active') {
          await db.collection(COLLECTIONS.seatHolds).updateOne(
            { _id: hold._id, status: 'Active' },
            { $set: { status: 'Expired', updatedAt: now } },
            { session },
          );
        }
        throw new ApiError('CONFLICT', 'The seat hold has expired. Create a new hold and try again.');
      }
      const counts = booking.participantCounts as Document;
      const expected = {
        adult: exact(counts.adult), child: exact(counts.child), infant: exact(counts.infant),
      };
      try { validateParticipantCounts(input.participantDetails, expected); }
      catch { throw new ApiError('VALIDATION_ERROR', 'Participant details do not match the held seats.', { participantDetails: 'Match adult, child, and infant counts.' }); }
      const tierDocs = await db.collection(COLLECTIONS.priceTiers).find({ departureId: booking.departureId }, { session }).toArray();
      const prices = Object.fromEntries(tierDocs.map((tier) => [tier.participantType, exact((tier.amount as Document).amount)]));
      if (prices.adult === undefined || prices.child === undefined || prices.infant === undefined) throw new ApiError('SERVICE_ERROR', 'Departure prices are incomplete.');
      const subtotal = calculateSubtotal(expected, prices);
      let couponId = (booking.couponId as ObjectId | null) ?? null;
      let discount = 0;
      if (couponId) {
        const [coupon, redemption] = await Promise.all([
          db.collection(COLLECTIONS.coupons).findOne({ _id: couponId }, { session }),
          db.collection(COLLECTIONS.couponRedemptions).findOne(
            { bookingId: _id, couponId },
            { session },
          ),
        ]);
        const evaluation = coupon
          ? evaluateCoupon(couponPolicy(coupon), {
              packageId: (booking.packageId as ObjectId).toHexString(), subtotal, now,
            })
          : { eligible: false as const, discount: 0 as const, reason: 'Coupon is missing.' };
        if (evaluation.eligible && redemption) {
          discount = evaluation.discount;
          await db.collection(COLLECTIONS.couponRedemptions).updateOne(
            { _id: redemption._id },
            { $set: { discountAmount: { amount: Long.fromNumber(discount), currency: 'BDT' } } },
            { session },
          );
        } else {
          await db.collection(COLLECTIONS.couponRedemptions).deleteOne(
            { bookingId: _id, couponId },
            { session },
          );
          if (coupon) {
            const remaining = await db.collection(COLLECTIONS.couponRedemptions).countDocuments(
              { couponId },
              { session },
            );
            await db.collection(COLLECTIONS.coupons).updateOne(
              { _id: couponId },
              { $set: { redeemedCount: Long.fromNumber(remaining), updatedAt: now } },
              { session },
            );
          }
          couponId = null;
        }
      }
      const serviceFee = exact((booking.serviceFee as Document).amount);
      const total = Math.max(0, subtotal - discount + serviceFee);
      const money = (amount: number) => ({ amount: Long.fromNumber(amount), currency: 'BDT' });
      const participantDocuments = input.participantDetails.map((participant) => ({
        bookingId: _id,
        departureId: booking.departureId,
        type: participant.type,
        name: participant.name,
        mobile: participant.mobile ?? null,
        emergencyContact: participant.emergencyContact ?? null,
        sensitiveDataRef: null,
        roomLabel: null,
        seatLabel: null,
        arrivalStatus: 'Pending',
        createdAt: now,
        updatedAt: now,
      }));
      await db.collection(COLLECTIONS.participants).insertMany(participantDocuments, { session });
      await db.collection(COLLECTIONS.seatHolds).updateOne(
        { _id: hold._id, status: 'Active', expiresAt: { $gt: now } },
        { $set: { status: 'Consumed', consumedAt: now, updatedAt: now } },
        { session },
      );
      const updated = {
        ...booking,
        subtotal: money(subtotal), discount: money(discount), total: money(total), couponId,
        submittedAt: now, updatedAt: now,
      };
      await bookings.updateOne(
        { _id, submittedAt: null },
        { $set: {
          subtotal: updated.subtotal,
          discount: updated.discount,
          total: updated.total,
          couponId,
          submittedAt: now,
          updatedAt: now,
        } },
        { session },
      );
      submitted = result(updated, participantDocuments.length);
    });
    if (!submitted) throw new ApiError('SERVICE_ERROR', 'Booking submission did not complete.');
    return submitted;
  } finally { await session.endSession(); }
}
