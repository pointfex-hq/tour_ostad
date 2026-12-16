import assert from 'node:assert/strict';
import test from 'node:test';
import { Long, ObjectId } from 'mongodb';
import {
  getPublicDepartureAvailability,
  getPublicPackageDetail,
} from '../lib/catalog/package-detail-repository';
import { packageCreateSchema } from '../lib/packages/package-validation';

test('accepts optional terms and cancellation policy in the package contract', () => {
  const result = packageCreateSchema.safeParse({
    slug: 'bandarban-cloud-lines',
    title: 'Bandarban Cloud Lines',
    description: 'A carefully planned three-day journey through Bandarban.',
    destination: 'Bandarban',
    durationDays: 3,
    difficulty: 'moderate',
    startingPrice: 9500,
    inclusions: [],
    exclusions: [],
    faq: [],
    galleryMediaIds: [],
    terms: 'Guests must follow the published safety instructions.',
    cancellationPolicy: 'Cancellation is available until 48 hours before departure.',
  });
  assert.equal(result.success, true);
});

test('public package lookup always requires Published status', async () => {
  let filter: unknown;
  const fakeDb = {
    collection: () => ({
      findOne: async (value: unknown) => {
        filter = value;
        return null;
      },
    }),
  };
  await assert.rejects(getPublicPackageDetail(fakeDb as never, 'hidden-draft', 'en'), /Package not found/);
  assert.deepEqual(filter, { slug: 'hidden-draft', status: 'Published' });
});

test('returns package tags and timed itinerary details to public tour pages', async () => {
  const packageId = new ObjectId('000000000000000000001771');
  const itineraryDay = {
    _id: new ObjectId('000000000000000000001772'),
    dayNumber: Long.fromNumber(1),
    title: 'Tea garden morning',
    body: 'Walk through the tea gardens with a local guide.',
    location: 'Malnicherra',
    mediaIds: [],
    slots: [
      { time: '08:30', window: 'Morning', activity: 'Breakfast then a guided garden walk.' },
    ],
  };
  const packageDocument = {
    _id: packageId,
    slug: 'sylhet-tea-morning',
    status: 'Published',
    title: 'Sylhet Tea Morning',
    description: 'A slow guided walk through the green tea gardens of Sylhet.',
    destination: 'Sylhet',
    durationDays: Long.fromNumber(1),
    difficulty: 'easy',
    tag: 'Green escape',
    startingPrice: { amount: Long.fromNumber(5000), currency: 'BDT' },
    coverMediaId: null,
    galleryMediaIds: [],
    inclusions: ['Local guide'],
    exclusions: ['Personal expenses'],
  };
  const cursor = (documents: unknown[]) => ({
    sort: () => cursor(documents),
    limit: () => cursor(documents),
    toArray: async () => documents,
  });
  const fakeDb = {
    collection: (name: string) => {
      if (name === 'packages') return { findOne: async () => packageDocument };
      if (name === 'itineraryDays') return { find: () => cursor([itineraryDay]) };
      if (name === 'departures' || name === 'reviews') {
        return {
          find: () => cursor([]),
          aggregate: () => ({ toArray: async () => [] }),
        };
      }
      return {};
    },
  };

  const result = await getPublicPackageDetail(
    fakeDb as never,
    'sylhet-tea-morning',
    'en',
    new Date('2026-12-14T00:00:00.000Z'),
  );
  assert.equal(result.tag, 'Green escape');
  assert.equal(result.itinerary[0]?.location, 'Malnicherra');
  assert.deepEqual(result.itinerary[0]?.slots, itineraryDay.slots);
});

test('returns server-derived public departure availability and exact prices', async () => {
  const departureId = new ObjectId('000000000000000000001777');
  const now = new Date('2026-12-14T00:00:00.000Z');
  const fakeDb = {
    collection: (name: string) => {
      if (name === 'departures') {
        return {
          findOne: async () => ({
            _id: departureId,
            status: 'Published',
            capacity: Long.fromNumber(12),
            confirmedSeats: Long.fromNumber(8),
            bookingOpensAt: null,
            bookingClosesAt: null,
          }),
        };
      }
      if (name === 'priceTiers') {
        return {
          find: () => ({
            toArray: async () => [
              { departureId, participantType: 'adult', amount: { amount: Long.fromNumber(8900) } },
              { departureId, participantType: 'child', amount: { amount: Long.fromNumber(6900) } },
              { departureId, participantType: 'infant', amount: { amount: Long.ZERO } },
            ],
          }),
        };
      }
      return {
        aggregate: () => ({
          toArray: async () => [{ _id: departureId, seats: Long.fromNumber(2) }],
        }),
      };
    },
  };
  const result = await getPublicDepartureAvailability(fakeDb as never, departureId.toHexString(), now);
  assert.equal(result.status, 'limited');
  assert.equal(result.availableSeats, 2);
  assert.deepEqual(result.priceTiers, { adult: 8900, child: 6900, infant: 0 });
});
