import assert from 'node:assert/strict';
import test from 'node:test';
import { bookingCollections } from '../lib/db/definitions/booking';
import { deriveHoldState, expireStaleHoldsBatch } from '../lib/bookings/hold-expiry-service';

test('derives authoritative active and expired countdown states', () => {
  const now = new Date('2026-12-14T12:00:00.000Z');
  assert.deepEqual(
    deriveHoldState({ status: 'Active', expiresAt: new Date('2026-12-14T12:05:00.000Z') }, now),
    { status: 'Active', expiresAt: '2026-12-14T12:05:00.000Z', secondsRemaining: 300 },
  );
  assert.equal(
    deriveHoldState({ status: 'Active', expiresAt: new Date('2026-12-14T11:59:00.000Z') }, now).status,
    'Expired',
  );
});

test('expires stale holds in a bounded idempotent batch', async () => {
  let updated = false;
  const fakeDb = {
    collection: () => ({
      find: () => ({ limit: () => ({ toArray: async () => [{ _id: 'hold-1' }] }) }),
      updateMany: async () => { updated = true; return { modifiedCount: 1 }; },
    }),
  };
  assert.equal(await expireStaleHoldsBatch(fakeDb as never), 1);
  assert.equal(updated, true);
});

test('keeps booking idempotency after the TTL hold document is deleted', () => {
  const bookings = bookingCollections.find((item) => item.name === 'bookings');
  const index = bookings?.indexes.find((item) => item.name === 'uq_bookings_idempotency');
  assert.equal(index?.unique, true);
  assert.equal(index?.sparse, true);
  assert.ok(!bookings?.validator.$jsonSchema.required.includes('idempotencyKey'));
});
