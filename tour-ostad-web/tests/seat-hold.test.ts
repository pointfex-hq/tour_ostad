import assert from 'node:assert/strict';
import test from 'node:test';
import { bookingCollections } from '../lib/db/definitions/booking';
import {
  calculateSubtotal,
  seatCount,
  seatHoldExpiresAt,
} from '../lib/bookings/seat-hold-repository';
import { seatHoldSchema } from '../lib/bookings/seat-hold-validation';

const participants = { adult: 2, child: 1, infant: 0 };

test('validates hold participants and contact without trusting client prices', () => {
  assert.equal(seatHoldSchema.safeParse({ departureId: '000000000000000000001777', participants, contact: { name: 'Guest Traveller', email: 'guest@example.com', mobile: '+8801712345678' } }).success, true);
  assert.equal(seatHoldSchema.safeParse({ departureId: '000000000000000000001777', participants, contact: { name: 'Guest Traveller', email: 'guest@example.com', mobile: '+880' } }).success, false);
  assert.equal(seatHoldSchema.safeParse({ departureId: 'bad', participants, contact: {} }).success, false);
  assert.equal(seatHoldSchema.safeParse({ departureId: '000000000000000000001777', participants, prices: { adult: 1 }, contact: { name: 'Guest Traveller', email: 'guest@example.com', mobile: '+8801712345678' } }).success, false);
});

test('calculates seat count and subtotal from server price tiers', () => {
  assert.equal(seatCount(participants), 3);
  assert.equal(calculateSubtotal(participants, { adult: 8900, child: 6900, infant: 0 }), 24700);
});

test('calculates hold expiry from the configured duration', () => {
  const now = new Date('2026-12-01T10:00:00.000Z');
  assert.equal(
    seatHoldExpiresAt(now, 25).toISOString(),
    '2026-12-01T10:25:00.000Z',
  );
});

test('defines a sparse unique idempotency index for backward-compatible holds', () => {
  const holds = bookingCollections.find((item) => item.name === 'seatHolds');
  const index = holds?.indexes.find((item) => item.name === 'uq_seat_holds_idempotency');
  assert.equal(index?.unique, true);
  assert.equal(index?.sparse, true);
  assert.ok(!holds?.validator.$jsonSchema.required.includes('idempotencyKey'));
});
