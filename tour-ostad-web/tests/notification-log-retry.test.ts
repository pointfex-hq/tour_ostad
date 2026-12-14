import assert from 'node:assert/strict';
import test from 'node:test';
import { ObjectId } from 'mongodb';
import { ApiError } from '../lib/server/api-envelope';
import { buildOpenApiSpec } from '../lib/server/openapi';
import {
  NOTIFICATION_MAX_ATTEMPTS,
  listNotificationLogs,
  retryFailedNotification,
} from '../lib/notifications/notification-log-repository';

type Stored = Record<string, unknown> & { _id: ObjectId };

function matches(document: Stored, filter: Record<string, unknown>): boolean {
  return Object.entries(filter).every(([key, expected]) => {
    const actual = document[key];
    if (expected && typeof expected === 'object' && '$lt' in expected) {
      return Number(actual) < Number((expected as { $lt: number }).$lt);
    }
    if (actual instanceof ObjectId && expected instanceof ObjectId) return actual.equals(expected);
    return actual === expected;
  });
}

function fakeDb(documents: Stored[]) {
  let lastQuery: Record<string, unknown> | null = null;
  const collection = {
    find: (query: Record<string, unknown>) => {
      lastQuery = query;
      let selected = documents.filter((document) => matches(document, query));
      const cursor = {
        sort: () => {
          selected = selected.slice().sort((left, right) =>
            (right.createdAt as Date).getTime() - (left.createdAt as Date).getTime(),
          );
          return cursor;
        },
        skip: (count: number) => {
          selected = selected.slice(count);
          return cursor;
        },
        limit: (count: number) => {
          selected = selected.slice(0, count);
          return cursor;
        },
        toArray: async () => selected,
      };
      return cursor;
    },
    countDocuments: async (query: Record<string, unknown>) => documents.filter((document) => matches(document, query)).length,
    findOneAndUpdate: async (
      filter: Record<string, unknown>,
      update: { $set: Record<string, unknown> },
    ) => {
      const document = documents.find((candidate) => matches(candidate, filter));
      if (!document) return null;
      Object.assign(document, update.$set);
      return document;
    },
    findOne: async (filter: Record<string, unknown>) => documents.find((document) => matches(document, filter)) ?? null,
  };
  return {
    db: { collection: () => collection },
    getLastQuery: () => lastQuery,
  };
}

function failedNotification(attemptCount = 1): Stored {
  return {
    _id: new ObjectId(),
    recipientAddress: 'customer@example.com',
    eventId: 'payment:TO-88:pending',
    subjectType: 'Booking',
    subjectId: 'TO-88',
    templateKey: 'payment.pending',
    channel: 'Email',
    status: 'Failed',
    attemptCount,
    nextAttemptAt: null,
    sentAt: null,
    failureReason: 'Provider unavailable',
    errorCode: 'TEMP_UNAVAILABLE',
    providerMessageId: null,
    createdAt: new Date('2026-12-14T08:00:00Z'),
    updatedAt: new Date('2026-12-14T08:01:00Z'),
  };
}

test('admin log filters, paginates, and masks email recipients', async () => {
  const document = failedNotification();
  const fake = fakeDb([document]);
  const result = await listNotificationLogs(fake.db as never, {
    status: 'Failed',
    channel: 'Email',
    page: 1,
    pageSize: 25,
  });

  assert.equal(result.total, 1);
  assert.equal(result.totalPages, 1);
  assert.equal(result.notifications[0].recipient, 'cu***@example.com');
  assert.equal(result.notifications[0].retryEligible, true);
  assert.deepEqual(fake.getLastQuery(), { status: 'Failed', channel: 'Email' });
});

test('admin retry returns an eligible failure to the durable queue', async () => {
  const document = failedNotification(2);
  const fake = fakeDb([document]);
  const retried = await retryFailedNotification(fake.db as never, document._id.toHexString(), new Date('2026-12-14T09:00:00Z'));

  assert.equal(retried.status, 'Queued');
  assert.equal(retried.attemptCount, 2);
  assert.equal(retried.failureReason, null);
  assert.equal(document.status, 'Queued');
});

test('notification remains terminal after the retry limit', async () => {
  const document = failedNotification(NOTIFICATION_MAX_ATTEMPTS);
  const fake = fakeDb([document]);
  await assert.rejects(
    retryFailedNotification(fake.db as never, document._id.toHexString()),
    (error: unknown) => error instanceof ApiError && error.code === 'CONFLICT' && /limit/.test(error.message),
  );
  assert.equal(document.status, 'Failed');
});

test('OpenAPI exposes the admin notification log and retry operations', () => {
  const paths = buildOpenApiSpec().paths as Record<string, unknown>;
  assert.ok(paths['/admin/notifications']);
  assert.ok(paths['/admin/notifications/{notificationId}/retry']);
});
