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
