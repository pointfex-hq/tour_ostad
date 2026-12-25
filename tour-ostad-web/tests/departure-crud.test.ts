import assert from 'node:assert/strict';
import test from 'node:test';
import { catalogCollections } from '../lib/db/definitions/catalog';
import { inclusiveCalendarDays, tripEndDate } from '../lib/departures/date-range';
import {
  assertCapacityAvailable,
  assertDepartureMatchesDuration,
  validateDepartureWindow,
} from '../lib/departures/departure-repository';
import {
  departureCancelSchema,
  departureCreateSchema,
  departureUpdateSchema,
} from '../lib/departures/departure-validation';

const validDeparture = {
  startDate: '2027-01-20T06:00:00+06:00',
  endDate: '2027-01-22T18:00:00+06:00',
  meetingPoint: 'Dhanmondi, Dhaka',
  capacity: 20,
  bookingOpensAt: '2026-12-20T00:00:00+06:00',
  bookingClosesAt: '2027-01-19T18:00:00+06:00',
  cancellationCutoffHours: 48,
  prices: { adult: 8900, child: 6900, infant: 0 },
};

test('validates departure creation, prices, and protected fields', () => {
  const parsed = departureCreateSchema.parse(validDeparture);
  assert.equal(parsed.prices.adult, 8900);
  assert.equal(departureCreateSchema.safeParse({ ...validDeparture, capacity: 0 }).success, false);
  assert.equal(departureCreateSchema.safeParse({ ...validDeparture, startDate: '2027-02-30' }).success, false);
  assert.equal(
    departureCreateSchema.safeParse({ ...validDeparture, startDate: '2000-01-01' }).success,
    false,
  );
  assert.equal(
    departureCreateSchema.safeParse({ ...validDeparture, prices: { ...validDeparture.prices, adult: 10.5 } }).success,
    false,
  );
  assert.equal(departureUpdateSchema.safeParse({ status: 'Completed' }).success, false);
  assert.equal(departureUpdateSchema.safeParse({ prices: {} }).success, false);
  assert.equal(departureCancelSchema.safeParse({ reason: 'no' }).success, false);
});

test('validates departure and booking date ordering', () => {
  assert.doesNotThrow(() =>
    validateDepartureWindow({
      startDate: new Date(validDeparture.startDate),
      endDate: new Date(validDeparture.endDate),
      bookingOpensAt: new Date(validDeparture.bookingOpensAt),
      bookingClosesAt: new Date(validDeparture.bookingClosesAt),
    }),
  );
  assert.throws(
    () =>
      validateDepartureWindow({
        startDate: new Date(validDeparture.startDate),
        endDate: new Date('2027-01-19T06:00:00+06:00'),
        bookingOpensAt: null,
        bookingClosesAt: null,
      }),
    /dates are inconsistent/,
  );
  assert.doesNotThrow(() =>
    validateDepartureWindow({
      startDate: new Date('2027-01-20T00:00:00.000Z'),
      endDate: new Date('2027-01-20T00:00:00.000Z'),
      bookingOpensAt: null,
      bookingClosesAt: null,
    }),
  );
});

test('rejects updating a departure to a past start date', () => {
  const today = new Intl.DateTimeFormat('en-CA', {
    timeZone: 'Asia/Dhaka',
    year: 'numeric',
    month: '2-digit',
    day: '2-digit',
  }).format(new Date());
  const yesterday = new Date(`${today}T00:00:00.000Z`);
  yesterday.setUTCDate(yesterday.getUTCDate() - 1);
  assert.equal(
    departureUpdateSchema.safeParse({ startDate: yesterday.toISOString().slice(0, 10) }).success,
    false,
  );
});

test('calculates inclusive trip dates consistently, including one-day trips', () => {
  assert.equal(tripEndDate('2026-12-17', 1), '2026-12-17');
  assert.equal(tripEndDate('2026-12-17', 3), '2026-12-19');
  assert.equal(inclusiveCalendarDays('2026-12-17', '2026-12-17'), 1);
  assert.equal(inclusiveCalendarDays('2026-12-17', '2026-12-18'), 2);
  assert.doesNotThrow(() => assertDepartureMatchesDuration('2026-12-17', '2026-12-19', 3));
  assert.doesNotThrow(() => assertDepartureMatchesDuration('2026-12-17', '2026-12-17', 1));
  assert.throws(
    () => assertDepartureMatchesDuration('2026-12-17', '2026-12-20', 3),
    /must match the package duration/,
  );
});

test('rejects capacity below confirmed plus active held seats', () => {
  assert.doesNotThrow(() => assertCapacityAvailable(12, 8, 4));
  assert.throws(() => assertCapacityAvailable(11, 8, 4), /lower than 12/);
});

test('extends the MongoDB departure contract without invalidating MO-02 seed records', () => {
  const departure = catalogCollections.find((definition) => definition.name === 'departures');
  assert.ok(departure);
  assert.ok(!departure.validator.$jsonSchema.required.includes('cancellationCutoffHours'));
  assert.deepEqual(departure.validator.$jsonSchema.properties.cancellationCutoffHours.bsonType, ['int', 'long']);
  assert.deepEqual(departure.validator.$jsonSchema.properties.cancelledAt.bsonType, ['date', 'null']);
});
