import assert from 'node:assert/strict';
import test from 'node:test';
import { Long, ObjectId, type Document } from 'mongodb';
import { COLLECTIONS as C } from '../lib/db/collection-names';
import {
  queueBookingDecisionNotifications,
  queueBookingSubmittedNotifications,
  queueDueTourReminders,
  queuePaymentStatusNotifications,
  queueRefundStatusNotifications,
} from '../lib/notifications/notification-triggers';

function equal(left: unknown, right: unknown): boolean {
  if (left instanceof ObjectId && right instanceof ObjectId) return left.equals(right);
  return left === right;
}

function matches(document: Document, filter: Document): boolean {
  return Object.entries(filter).every(([key, expected]) => {
    const actual = document[key];
    if (expected && typeof expected === 'object' && !(expected instanceof ObjectId)) {
      if ('$in' in expected) return (expected.$in as unknown[]).some(value => equal(actual, value));
      if ('$gte' in expected || '$lt' in expected) {
        const time = (actual as Date).getTime();
        return (!expected.$gte || time >= (expected.$gte as Date).getTime()) &&
          (!expected.$lt || time < (expected.$lt as Date).getTime());
      }
    }
    return equal(actual, expected);
  });
}

function fakeDb(options: { failNotifications?: boolean; startDate?: Date } = {}) {
  const userId = new ObjectId('000000000000000000000105');
  const packageId = new ObjectId('000000000000000000000305');
  const departureId = new ObjectId('000000000000000000000405');
  const bookingId = new ObjectId('000000000000000000000205');
  const paymentId = new ObjectId('000000000000000000000505');
  const refundId = new ObjectId('000000000000000000000605');
  const startDate = options.startDate ?? new Date('2026-12-17T10:30:00.000Z');
  const collections: Record<string, Document[]> = {
    [C.users]: [{ _id: userId, email: 'customer@example.com', preferredLanguage: 'en' }],
    [C.packages]: [{ _id: packageId, title: 'Sajek Valley Escape' }],
    [C.departures]: [{
      _id: departureId,
      packageId,
      startDate,
      meetingPoint: 'Dhaka',
      status: 'Scheduled',
    }],
    [C.bookings]: [{
      _id: bookingId,
      reference: 'TO-2026-42',
      userId,
      packageId,
      departureId,
      status: 'Confirmed',
      contact: { email: 'booking@example.com' },
    }],
    [C.payments]: [{
      _id: paymentId,
      bookingId,
      status: 'Verified',
      amount: { amount: Long.fromNumber(12000), currency: 'BDT' },
      tranId: 'TX-42',
      rejectionReason: null,
    }],
    [C.refunds]: [{
      _id: refundId,
      bookingId,
      status: 'Processed',
      amount: { amount: Long.fromNumber(5000), currency: 'BDT' },
      payoutReference: 'RF-42',
      reason: 'Approved refund',
    }],
    [C.notifications]: [],
    [C.notificationTemplates]: [],
  };

  const db = {
    collection: (name: string) => {
      const rows = collections[name] ?? [];
      return {
        findOne: async (filter: Document) => rows.find(row => matches(row, filter)) ?? null,
        find: (filter: Document) => ({
          toArray: async () => rows.filter(row => matches(row, filter)),
        }),
        insertOne: async (document: Document) => {
          if (options.failNotifications && name === C.notifications) throw new Error('queue unavailable');
          if (name === C.notifications) {
            const duplicate = rows.find(row =>
              row.eventId === document.eventId && row.channel === document.channel &&
              (document.channel === 'Email'
                ? row.recipientAddress === document.recipientAddress
                : equal(row.recipientUserId, document.recipientUserId)),
            );
            if (duplicate) throw Object.assign(new Error('duplicate'), { code: 11000 });
          }
          const insertedId = new ObjectId();
          rows.push({ ...document, _id: insertedId });
          return { insertedId };
        },
      };
    },
  };

  return {
    db,
    ids: { bookingId, departureId, paymentId, refundId },
    notifications: collections[C.notifications],
    payments: collections[C.payments],
    refunds: collections[C.refunds],
  };
}

test('booking submission queues the correct email and in-app template once', async () => {
  const fake = fakeDb();
  const first = await queueBookingSubmittedNotifications(fake.db as never, fake.ids.bookingId.toHexString());
  const replay = await queueBookingSubmittedNotifications(fake.db as never, fake.ids.bookingId.toHexString());

  assert.deepEqual(first, { queued: 2, deduplicated: 0, failed: 0, skipped: 0 });
  assert.deepEqual(replay, { queued: 0, deduplicated: 2, failed: 0, skipped: 0 });
  assert.deepEqual(new Set(fake.notifications.map(item => item.channel)), new Set(['Email', 'InApp']));
  assert.equal(fake.notifications.every(item => item.templateKey === 'booking.submitted'), true);
});

test('booking decisions select confirmed and rejected templates', async () => {
  const fake = fakeDb();
  await queueBookingDecisionNotifications(fake.db as never, fake.ids.bookingId.toHexString(), 'Confirmed');
  await queueBookingDecisionNotifications(fake.db as never, fake.ids.bookingId.toHexString(), 'Rejected', 'Capacity changed');

  assert.deepEqual(
    new Set(fake.notifications.map(item => item.templateKey)),
    new Set(['booking.confirmed', 'booking.rejected']),
  );
  assert.equal(fake.notifications.filter(item => item.templateKey === 'booking.rejected').every(item =>
    String(item.body).includes('Capacity changed')), true);
});

test('verified and rejected payment records select authoritative status templates', async () => {
  const fake = fakeDb();
  await queuePaymentStatusNotifications(fake.db as never, fake.ids.paymentId.toHexString());
  fake.payments[0].status = 'Rejected';
  fake.payments[0].rejectionReason = 'Reference could not be verified.';
  await queuePaymentStatusNotifications(fake.db as never, fake.ids.paymentId.toHexString());

  assert.deepEqual(
    new Set(fake.notifications.map(item => item.templateKey)),
    new Set(['payment.success', 'payment.failure']),
  );
  assert.equal(fake.notifications.filter(item => item.templateKey === 'payment.success').every(item =>
    String(item.body).includes('TX-42')), true);
});

test('processed and rejected refunds queue distinct customer outcomes', async () => {
  const fake = fakeDb();
  await queueRefundStatusNotifications(fake.db as never, fake.ids.refundId.toHexString());
  fake.refunds[0].status = 'Rejected';
  fake.refunds[0].reason = 'Refund policy did not apply.';
  await queueRefundStatusNotifications(fake.db as never, fake.ids.refundId.toHexString());

  assert.deepEqual(
    new Set(fake.notifications.map(item => item.templateKey)),
    new Set(['refund.processed', 'refund.rejected']),
  );
});

test('reminder scheduler queues the 3-day in-app template for confirmed customers', async () => {
  const fake = fakeDb();
  const result = await queueDueTourReminders(fake.db as never, {
    now: new Date('2026-12-14T10:00:00.000Z'),
    windowMinutes: 60,
  });

  assert.deepEqual(result, { queued: 1, deduplicated: 0, failed: 0, skipped: 0 });
  assert.equal(fake.notifications[0].templateKey, 'tour.reminder');
  assert.equal(fake.notifications[0].channel, 'InApp');
  assert.equal(fake.notifications[0].eventId, `reminder:${fake.ids.bookingId}:${fake.ids.departureId}:3d`);
});

test('reminder scheduler queues the separate 1-day event idempotently', async () => {
  const fake = fakeDb({ startDate: new Date('2026-12-15T10:30:00.000Z') });
  const first = await queueDueTourReminders(fake.db as never, {
    now: new Date('2026-12-14T10:00:00.000Z'),
    windowMinutes: 60,
  });
  const replay = await queueDueTourReminders(fake.db as never, {
    now: new Date('2026-12-14T10:00:00.000Z'),
    windowMinutes: 60,
  });

  assert.deepEqual(first, { queued: 1, deduplicated: 0, failed: 0, skipped: 0 });
  assert.deepEqual(replay, { queued: 0, deduplicated: 1, failed: 0, skipped: 0 });
  assert.equal(fake.notifications[0].eventId, `reminder:${fake.ids.bookingId}:${fake.ids.departureId}:1d`);
});

test('queue failures are isolated and never reject the business trigger', async () => {
  const fake = fakeDb({ failNotifications: true });
  const result = await queueBookingSubmittedNotifications(fake.db as never, fake.ids.bookingId.toHexString());
  assert.deepEqual(result, { queued: 0, deduplicated: 0, failed: 2, skipped: 0 });
});
