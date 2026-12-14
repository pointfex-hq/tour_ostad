import assert from 'node:assert/strict';
import test from 'node:test';
import { bookingCollections } from '../lib/db/definitions/booking';
import { packageCreateSchema } from '../lib/packages/package-validation';
import {
  bookingApprovalSchema,
  bookingRejectionSchema,
  canTransitionBooking,
  paymentCanConfirmBooking,
} from '../lib/bookings/booking-state-validation';

test('booking state machine permits only the documented transitions', () => {
  assert.equal(canTransitionBooking('Pending', 'Confirmed'), true);
  assert.equal(canTransitionBooking('Pending', 'Rejected'), true);
  assert.equal(canTransitionBooking('Confirmed', 'Completed'), true);
  assert.equal(canTransitionBooking('Confirmed', 'Pending'), false);
  assert.equal(canTransitionBooking('Rejected', 'Confirmed'), false);
  assert.equal(canTransitionBooking('Completed', 'Cancelled'), false);
});

test('reject requires a meaningful reason while approval reason stays optional', () => {
  assert.equal(bookingApprovalSchema.safeParse({}).success, true);
  assert.equal(bookingApprovalSchema.safeParse({ total: 10 }).success, false);
  assert.equal(bookingRejectionSchema.safeParse({ reason: 'No' }).success, false);
  assert.equal(bookingRejectionSchema.safeParse({ reason: 'Departure date is unavailable.' }).success, true);
});

test('payment hook accepts only verified full or advance payments', () => {
  assert.equal(paymentCanConfirmBooking({ status: 'Verified', paymentType: 'Full' }), true);
  assert.equal(paymentCanConfirmBooking({ status: 'Verified', paymentType: 'Advance' }), true);
  assert.equal(paymentCanConfirmBooking({ status: 'PendingVerification', paymentType: 'Full' }), false);
  assert.equal(paymentCanConfirmBooking({ status: 'Verified', paymentType: 'Balance' }), false);
});

test('tour confirmation mode is constrained and defaults safely in repository behavior', () => {
  assert.equal(packageCreateSchema.safeParse({ confirmationMode: 'BrowserRedirect' }).success, false);
  const booking = bookingCollections.find((definition) => definition.name === 'bookings');
  assert.ok(booking);
  const properties = booking.validator.$jsonSchema.properties;
  assert.equal(properties.statusHistory.bsonType, 'array');
  assert.ok(properties.statusHistory.items.required.includes('idempotencyKey'));
});
