import { Decimal128, Long, ObjectId, type Db, type Document } from 'mongodb';
import { COLLECTIONS as C } from '../db/collection-names';
import { queueEmailNotification, queueInAppNotification } from './notification-service';
import type { NotificationLanguage, NotificationTemplateKey } from './template-catalog';

export type NotificationTriggerResult = {
  queued: number;
  deduplicated: number;
  failed: number;
  skipped: number;
};

type BookingContext = {
  bookingId: ObjectId;
  reference: string;
  recipientAddress: string;
  recipientUserId?: ObjectId;
  language: NotificationLanguage;
  tourName: string;
  departureId: ObjectId;
};

type CustomerEvent = {
  eventId: string;
  templateKey: NotificationTemplateKey;
  subjectType: string;
  subjectId: string;
  variables: Readonly<Record<string, string | number>>;
  data?: Record<string, unknown>;
};

const emptyResult = (): NotificationTriggerResult => ({ queued: 0, deduplicated: 0, failed: 0, skipped: 0 });

function mergeResult(target: NotificationTriggerResult, source: NotificationTriggerResult) {
  target.queued += source.queued;
  target.deduplicated += source.deduplicated;
  target.failed += source.failed;
  target.skipped += source.skipped;
  return target;
}

function objectId(value: string): ObjectId {
  if (!ObjectId.isValid(value)) throw new Error('Notification event subject is invalid.');
  return new ObjectId(value);
}

function exact(value: unknown): number {
  if (value instanceof Long) return value.toNumber();
  if (value instanceof Decimal128) return Number(value.toString());
  if (typeof value === 'number' && Number.isFinite(value)) return value;
  throw new Error('Notification event amount is invalid.');
}

function amount(value: unknown): string {
  const money = value as Document | null;
  return `BDT ${exact(money?.amount).toLocaleString('en-BD')}`;
}

function language(value: unknown): NotificationLanguage {
  return value === 'bn' ? 'bn' : 'en';
}

function dateLabel(value: Date, selectedLanguage: NotificationLanguage): string {
  return new Intl.DateTimeFormat(selectedLanguage === 'bn' ? 'bn-BD' : 'en-GB', {
    dateStyle: 'medium',
    timeZone: 'Asia/Dhaka',
  }).format(value);
}

async function loadBookingContext(db: Db, bookingId: string | ObjectId): Promise<BookingContext> {
  const _id = typeof bookingId === 'string' ? objectId(bookingId) : bookingId;
  const booking = await db.collection(C.bookings).findOne(
    { _id },
    { projection: { reference: 1, userId: 1, contact: 1, packageId: 1, departureId: 1 } },
  );
  if (!booking) throw new Error('Notification booking was not found.');

  const [tour, user] = await Promise.all([
    db.collection(C.packages).findOne({ _id: booking.packageId }, { projection: { title: 1 } }),
    booking.userId instanceof ObjectId
      ? db.collection(C.users).findOne(
        { _id: booking.userId },
        { projection: { email: 1, preferredLanguage: 1 } },
      )
      : null,
  ]);
  const contact = booking.contact as Document | undefined;
  const recipientAddress = String(user?.email ?? contact?.email ?? '').trim();
  if (!recipientAddress) throw new Error('Notification recipient is missing.');

  return {
    bookingId: _id,
    reference: String(booking.reference),
    recipientAddress,
    ...(booking.userId instanceof ObjectId ? { recipientUserId: booking.userId } : {}),
    language: language(user?.preferredLanguage),
    tourName: String(tour?.title ?? 'your tour'),
    departureId: booking.departureId as ObjectId,
  };
}

async function isolated(label: string, action: () => Promise<{ deduplicated: boolean }>): Promise<NotificationTriggerResult> {
  try {
    const result = await action();
    return {
      queued: result.deduplicated ? 0 : 1,
      deduplicated: result.deduplicated ? 1 : 0,
      failed: 0,
      skipped: 0,
    };
  } catch {
    console.error(`[notification-trigger:${label}] enqueue failed`);
    return { queued: 0, deduplicated: 0, failed: 1, skipped: 0 };
  }
}

async function dispatchCustomerEvent(
  db: Db,
  context: BookingContext,
  event: CustomerEvent,
  now: Date,
): Promise<NotificationTriggerResult> {
  const deliveries = [
    isolated(`${event.templateKey}:email`, () => queueEmailNotification(db, {
      recipientUserId: context.recipientUserId,
      recipientAddress: context.recipientAddress,
      eventId: event.eventId,
      subjectType: event.subjectType,
      subjectId: event.subjectId,
      templateKey: event.templateKey,
      language: context.language,
      variables: event.variables,
      data: event.data,
    }, now)),
  ];
  if (context.recipientUserId) {
    deliveries.push(isolated(`${event.templateKey}:in-app`, () => queueInAppNotification(db, {
      recipientUserId: context.recipientUserId!,
      eventId: event.eventId,
      subjectType: event.subjectType,
      subjectId: event.subjectId,
      templateKey: event.templateKey,
      language: context.language,
      variables: event.variables,
      data: event.data,
    }, now)));
  }
  const results = await Promise.all(deliveries);
  return results.reduce(mergeResult, emptyResult());
}

async function safeTrigger(
  label: string,
  action: () => Promise<NotificationTriggerResult>,
): Promise<NotificationTriggerResult> {
  try {
    return await action();
  } catch {
    console.error(`[notification-trigger:${label}] event resolution failed`);
    return { queued: 0, deduplicated: 0, failed: 1, skipped: 0 };
  }
}

export async function queueBookingSubmittedNotifications(db: Db, bookingId: string, now = new Date()) {
  return safeTrigger('booking.submitted', async () => {
    const context = await loadBookingContext(db, bookingId);
    return dispatchCustomerEvent(db, context, {
      eventId: `booking:${bookingId}:submitted`,
      templateKey: 'booking.submitted',
      subjectType: 'Booking',
      subjectId: bookingId,
      variables: { bookingReference: context.reference, tourName: context.tourName },
      data: { bookingId, status: 'Pending' },
    }, now);
  });
}

export async function queueBookingDecisionNotifications(
  db: Db,
  bookingId: string,
  status: 'Confirmed' | 'Rejected',
  reason?: string,
  now = new Date(),
) {
  return safeTrigger(`booking.${status.toLowerCase()}`, async () => {
    const context = await loadBookingContext(db, bookingId);
    const confirmed = status === 'Confirmed';
    return dispatchCustomerEvent(db, context, {
      eventId: `booking:${bookingId}:${status.toLowerCase()}`,
      templateKey: confirmed ? 'booking.confirmed' : 'booking.rejected',
      subjectType: 'Booking',
      subjectId: bookingId,
      variables: confirmed
        ? {
            bookingReference: context.reference,
            tourName: context.tourName,
            paymentInstructions: 'Open your booking to review the current payment status and next step.',
          }
        : {
            bookingReference: context.reference,
            tourName: context.tourName,
            nextStep: reason?.trim() || 'Please contact support if you need help.',
          },
      data: { bookingId, status },
    }, now);
  });
}

export async function queuePaymentStatusNotifications(db: Db, paymentId: string, now = new Date()) {
  return safeTrigger('payment.status', async () => {
    const _id = objectId(paymentId);
    const payment = await db.collection(C.payments).findOne(
      { _id },
      { projection: { bookingId: 1, status: 1, amount: 1, tranId: 1, rejectionReason: 1 } },
    );
    if (!payment) throw new Error('Notification payment was not found.');
    if (payment.status !== 'Verified' && payment.status !== 'Rejected') {
      return { queued: 0, deduplicated: 0, failed: 0, skipped: 1 };
    }
    const context = await loadBookingContext(db, payment.bookingId as ObjectId);
    const verified = payment.status === 'Verified';
    return dispatchCustomerEvent(db, context, {
      eventId: `payment:${paymentId}:${String(payment.status).toLowerCase()}`,
      templateKey: verified ? 'payment.success' : 'payment.failure',
      subjectType: 'Payment',
      subjectId: paymentId,
      variables: verified
        ? {
            bookingReference: context.reference,
            amount: amount(payment.amount),
            transactionReference: String(payment.tranId),
          }
        : {
            bookingReference: context.reference,
            retryInstructions: String(payment.rejectionReason ?? 'Please retry or contact support.'),
          },
      data: { bookingId: context.bookingId.toHexString(), paymentId, status: payment.status },
    }, now);
  });
}

export async function queueRefundStatusNotifications(db: Db, refundId: string, now = new Date()) {
  return safeTrigger('refund.status', async () => {
    const _id = objectId(refundId);
    const refund = await db.collection(C.refunds).findOne(
      { _id },
      { projection: { bookingId: 1, status: 1, amount: 1, payoutReference: 1, reason: 1 } },
    );
    if (!refund) throw new Error('Notification refund was not found.');
    if (refund.status !== 'Processed' && refund.status !== 'Rejected') {
      return { queued: 0, deduplicated: 0, failed: 0, skipped: 1 };
    }
    const context = await loadBookingContext(db, refund.bookingId as ObjectId);
    const processed = refund.status === 'Processed';
    return dispatchCustomerEvent(db, context, {
      eventId: `refund:${refundId}:${String(refund.status).toLowerCase()}`,
      templateKey: processed ? 'refund.processed' : 'refund.rejected',
      subjectType: 'Refund',
      subjectId: refundId,
      variables: processed
        ? {
            bookingReference: context.reference,
            amount: amount(refund.amount),
            refundReference: String(refund.payoutReference ?? 'Pending bank reference'),
          }
        : {
            bookingReference: context.reference,
            nextStep: String(refund.reason ?? 'Please contact support for details.'),
          },
      data: { bookingId: context.bookingId.toHexString(), refundId, status: refund.status },
    }, now);
  });
}

async function queueTourReminder(
  db: Db,
  bookingId: ObjectId,
  departure: Document,
  daysBefore: 3 | 1,
  now: Date,
): Promise<NotificationTriggerResult> {
  return safeTrigger('tour.reminder', async () => {
    const context = await loadBookingContext(db, bookingId);
    if (!context.recipientUserId) return { queued: 0, deduplicated: 0, failed: 0, skipped: 1 };
    return isolated('tour.reminder:in-app', () => queueInAppNotification(db, {
      recipientUserId: context.recipientUserId!,
      eventId: `reminder:${bookingId.toHexString()}:${departure._id.toHexString()}:${daysBefore}d`,
      subjectType: 'Departure',
      subjectId: departure._id.toHexString(),
      templateKey: 'tour.reminder',
      language: context.language,
      variables: {
        tourName: context.tourName,
        daysBefore,
        departureDate: dateLabel(departure.startDate as Date, context.language),
        bookingReference: context.reference,
        meetingPoint: String(departure.meetingPoint),
      },
      data: { bookingId: bookingId.toHexString(), departureId: departure._id.toHexString(), daysBefore },
    }, now));
  });
}

export async function queueDueTourReminders(
  db: Db,
  options: { now?: Date; windowMinutes?: number } = {},
): Promise<NotificationTriggerResult> {
  const now = options.now ?? new Date();
  const windowMinutes = Math.min(Math.max(options.windowMinutes ?? 60, 1), 24 * 60);
  const result = emptyResult();

  for (const daysBefore of [3, 1] as const) {
    const from = new Date(now.getTime() + daysBefore * 24 * 60 * 60 * 1000);
    const to = new Date(from.getTime() + windowMinutes * 60 * 1000);
    const departures = await db.collection(C.departures).find({
      status: { $in: ['Published', 'Scheduled'] },
      startDate: { $gte: from, $lt: to },
    }).toArray();
    for (const departure of departures) {
      const bookings = await db.collection(C.bookings).find(
        { departureId: departure._id, status: 'Confirmed' },
        { projection: { _id: 1 } },
      ).toArray();
      for (const booking of bookings) {
        mergeResult(result, await queueTourReminder(db, booking._id, departure, daysBefore, now));
      }
    }
  }
  return result;
}
