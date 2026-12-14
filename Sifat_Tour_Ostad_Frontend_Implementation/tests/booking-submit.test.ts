import assert from 'node:assert/strict';
import test from 'node:test';
import { bookingCollections } from '../lib/db/definitions/booking';
import { bookingSubmitSchema, validateParticipantCounts } from '../lib/bookings/booking-submit-validation';

const details = [
  { name: 'Adult One', type: 'adult' as const, mobile: '+8801711111111', emergencyContact: null },
  { name: 'Child One', type: 'child' as const, mobile: null, emergencyContact: { name: 'Adult One', mobile: '+8801711111111' } },
];

test('validates participant details and rejects unsafe fields', () => {
  assert.equal(bookingSubmitSchema.safeParse({ participantDetails: details }).success, true);
  assert.equal(bookingSubmitSchema.safeParse({ participantDetails: details, total: 1 }).success, false);
});

test('requires participant types to match the held counts exactly', () => {
  assert.doesNotThrow(() => validateParticipantCounts(details, { adult: 1, child: 1, infant: 0 }));
  assert.throws(() => validateParticipantCounts(details, { adult: 2, child: 0, infant: 0 }), /must match/);
});

test('adds a backward-compatible submitted timestamp to booking schema', () => {
  const bookings = bookingCollections.find((item) => item.name === 'bookings');
  assert.deepEqual(bookings?.validator.$jsonSchema.properties.submittedAt.bsonType, ['date', 'null']);
  assert.ok(!bookings?.validator.$jsonSchema.required.includes('submittedAt'));
});
