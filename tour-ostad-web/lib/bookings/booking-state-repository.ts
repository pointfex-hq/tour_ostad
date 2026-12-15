import { Long, ObjectId, type ClientSession, type Db, type Document } from 'mongodb';
import { COLLECTIONS } from '../db/collection-names';
import { ApiError } from '../server/api-envelope';
import {
  queueBookingDecisionNotifications,
  queuePaymentStatusNotifications,
} from '../notifications/notification-triggers';
import {
  bookingTransitionTarget,
  canTransitionBooking,
  paymentCanConfirmBooking,
  type BookingStatus,
} from './booking-state-validation';

type TransitionActor = { id: string; type: 'staff' | 'system' | 'payment' };
type AdminAction = 'approve' | 'reject' | 'cancel';

function objectId(value: string, resource: 'Booking' | 'Payment'): ObjectId {
  if (!ObjectId.isValid(value)) throw new ApiError('NOT_FOUND', `${resource} not found.`);
  return new ObjectId(value);
}

function integer(value: unknown): number {
  if (value instanceof Long) return value.toNumber();
  if (typeof value === 'number' && Number.isInteger(value)) return value;
  throw new ApiError('SERVICE_ERROR', 'Stored participant count is invalid.');
}

function seatCount(booking: Document): number {
  const counts = booking.participantCounts as Document;
  return integer(counts.adult) + integer(counts.child) + integer(counts.infant);
}

function transitionResult(booking: Document, previousStatus: BookingStatus, replayed: boolean) {
  return {
    bookingId: (booking._id as ObjectId).toHexString(),
    reference: booking.reference as string,
    previousStatus,
    status: booking.status as BookingStatus,
    confirmedAt: booking.confirmedAt instanceof Date ? booking.confirmedAt.toISOString() : null,
    rejectedAt: booking.rejectedAt instanceof Date ? booking.rejectedAt.toISOString() : null,
    replayed,
  };
}

async function applyTransition(
  db: Db,
  session: ClientSession,
  booking: Document,
  target: BookingStatus,
  actor: TransitionActor,
  idempotencyKey: string,
  reason: string,
  now: Date,
) {
  const history = ((booking.statusHistory as Document[] | undefined) ?? []);
  const replay = history.find((entry) => entry.idempotencyKey === idempotencyKey);
  if (replay) {
    if (replay.newStatus !== target) {
      throw new ApiError('CONFLICT', 'That idempotency key was already used for another transition.');
    }
    return transitionResult(booking, replay.previousStatus as BookingStatus, true);
  }

  const previousStatus = booking.status as BookingStatus;
  if (!canTransitionBooking(previousStatus, target)) {
    throw new ApiError('CONFLICT', `${previousStatus} bookings cannot transition to ${target}.`);
  }
  if (!(booking.submittedAt instanceof Date)) {
    throw new ApiError('CONFLICT', 'Submit participant details before changing booking status.');
  }

  if (target === 'Confirmed') {
    const seats = seatCount(booking);
    const departure = await db.collection(COLLECTIONS.departures).updateOne(
      {
        _id: booking.departureId,
        status: { $in: ['Published', 'Scheduled'] },
        $expr: { $lte: [{ $add: ['$confirmedSeats', seats] }, '$capacity'] },
      },
      { $inc: { confirmedSeats: Long.fromNumber(seats) }, $set: { updatedAt: now } },
      { session },
    );
    if (departure.modifiedCount !== 1) {
      throw new ApiError('CONFLICT', 'The departure no longer has enough seats for confirmation.');
    }
  }

  if (target === 'Rejected') {
    await db.collection(COLLECTIONS.seatHolds).updateOne(
      { bookingId: booking._id, status: { $in: ['Active', 'Consumed'] } },
      { $set: { status: 'Released', releasedAt: now, updatedAt: now } },
      { session },
    );
  }

  const event = {
    previousStatus,
    newStatus: target,
    actorId: actor.id,
    actorType: actor.type,
    reason,
    idempotencyKey,
    occurredAt: now,
  };
  const timestamps: Document = { updatedAt: now };
  if (target === 'Confirmed') timestamps.confirmedAt = now;
  if (target === 'Rejected') timestamps.rejectedAt = now;
  if (target === 'Cancelled') timestamps.cancelledAt = now;
  if (target === 'Completed') timestamps.completedAt = now;

  const update = await db.collection(COLLECTIONS.bookings).updateOne(
    { _id: booking._id, status: previousStatus, 'statusHistory.idempotencyKey': { $ne: idempotencyKey } },
    { $set: { status: target, ...timestamps }, $push: { statusHistory: event } } as Document,
    { session },
  );
  if (update.modifiedCount !== 1) throw new ApiError('CONFLICT', 'Booking status changed concurrently.');
  return transitionResult({ ...booking, status: target, ...timestamps }, previousStatus, false);
}

export async function transitionBookingByAdmin(
  db: Db,
  bookingId: string,
  action: AdminAction,
  actorId: string,
  idempotencyKey: string,
  reason?: string,
  now = new Date(),
) {
  const _id = objectId(bookingId, 'Booking');
  const target = bookingTransitionTarget(action);
  const session = db.client.startSession();
  try {
    let result: ReturnType<typeof transitionResult> | undefined;
    await session.withTransaction(async () => {
      const booking = await db.collection(COLLECTIONS.bookings).findOne({ _id }, { session });
      if (!booking) throw new ApiError('NOT_FOUND', 'Booking not found.');
      result = await applyTransition(
        db,
        session,
        booking,
        target,
        { id: actorId, type: 'staff' },
        idempotencyKey,
        reason ?? 'Approved by administrator.',
        now,
      );
    });
    if (!result) throw new ApiError('SERVICE_ERROR', 'Booking transition did not complete.');
    return result;
  } finally {
    await session.endSession();
  }
}

/** Called only after the payment service has persisted an authoritative Verified payment. */
export async function confirmBookingFromVerifiedPayment(
  db: Db,
  bookingId: string,
  paymentId: string,
  now = new Date(),
) {
  const bookingObjectId = objectId(bookingId, 'Booking');
  const paymentObjectId = objectId(paymentId, 'Payment');
  const session = db.client.startSession();
  try {
    let result: ReturnType<typeof transitionResult> | { bookingId: string; status: BookingStatus; transitioned: false } | undefined;
    await session.withTransaction(async () => {
      const booking = await db.collection(COLLECTIONS.bookings).findOne({ _id: bookingObjectId }, { session });
      if (!booking) throw new ApiError('NOT_FOUND', 'Booking not found.');
      const payment = await db.collection(COLLECTIONS.payments).findOne(
        { _id: paymentObjectId, bookingId: bookingObjectId },
        { session },
      );
      if (!payment || !paymentCanConfirmBooking({ status: String(payment.status), paymentType: String(payment.paymentType) })) {
        throw new ApiError('CONFLICT', 'Only an authoritative verified full or advance payment can confirm a booking.');
      }
      const tour = await db.collection(COLLECTIONS.packages).findOne({ _id: booking.packageId }, { session });
      if (!tour) throw new ApiError('SERVICE_ERROR', 'The booking package is missing.');
      if ((tour.confirmationMode ?? 'AdminApproval') !== 'AutoPayment') {
        result = { bookingId, status: booking.status as BookingStatus, transitioned: false };
        return;
      }
      result = await applyTransition(
        db,
        session,
        booking,
        'Confirmed',
        { id: paymentId, type: 'payment' },
        `verified-payment:${paymentId}`,
        'Confirmed after authoritative payment verification.',
        now,
      );
    });
    if (!result) throw new ApiError('SERVICE_ERROR', 'Payment confirmation hook did not complete.');
    await queuePaymentStatusNotifications(db, paymentId, now);
    if (result.status === 'Confirmed') {
      await queueBookingDecisionNotifications(db, bookingId, 'Confirmed', undefined, now);
    }
    return result;
  } finally {
    await session.endSession();
  }
}
