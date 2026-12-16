import assert from 'node:assert/strict';
import test from 'node:test';
import { Long, ObjectId } from 'mongodb';
import { deriveDepartureAvailability } from '../lib/departures/departure-availability';
import { buildCatalogPipeline, listPublicPackages } from '../lib/catalog/catalog-repository';
import { catalogQuerySchema, normalizeCatalogQuery } from '../lib/catalog/catalog-validation';

test('normalizes canonical and existing frontend catalog filters', () => {
  const parsed = catalogQuerySchema.parse({
    q: 'Sajek',
    duration: '1-2 days',
    type: 'moderate',
    sort: 'Price: low to high',
    page: '2',
  });
  assert.deepEqual(normalizeCatalogQuery(parsed), {
    q: 'Sajek',
    durationMin: 1,
    durationMax: 2,
    difficulty: 'moderate',
    sort: 'price_asc',
    page: 2,
    pageSize: 12,
    lang: 'en',
  });
  assert.equal(catalogQuerySchema.safeParse({ minPrice: '9000', maxPrice: '1000' }).success, false);
  assert.equal(catalogQuerySchema.safeParse({ departureFrom: '2027-02-30' }).success, false);

  const customDuration = normalizeCatalogQuery(
    catalogQuerySchema.parse({
      duration: 'Custom duration',
      durationMin: '5',
      durationMax: '7',
    }),
  );
  assert.equal(customDuration.durationMin, 5);
  assert.equal(customDuration.durationMax, 7);
});

test('always constrains catalog aggregation to published packages', () => {
  const filters = normalizeCatalogQuery(
    catalogQuerySchema.parse({ departureFrom: '2027-01-01', departureTo: '2027-01-31' }),
  );
  const pipeline = buildCatalogPipeline(filters, new Date('2026-12-14T00:00:00.000Z'));
  assert.deepEqual(pipeline[0], { $match: { status: 'Published' } });
  assert.ok(pipeline.some((stage) => '$lookup' in stage));
  assert.ok(pipeline.some((stage) => '$facet' in stage));
});

test('derives public seats from confirmed and unexpired held seats', () => {
  assert.deepEqual(
    deriveDepartureAvailability({
      status: 'Published',
      capacity: 12,
      confirmedSeats: 8,
      heldSeats: 2,
      bookingOpensAt: null,
      bookingClosesAt: null,
      now: new Date('2026-12-14T00:00:00.000Z'),
    }),
    { availableSeats: 2, availability: 'limited' },
  );
  assert.equal(
    deriveDepartureAvailability({
      status: 'Draft',
      capacity: 12,
      confirmedSeats: 0,
      heldSeats: 0,
      bookingOpensAt: null,
      bookingClosesAt: null,
      now: new Date('2026-12-14T00:00:00.000Z'),
    }).availability,
    'not_open',
  );
});

test('maps a published MongoDB package into the localized public card contract', async () => {
  const fakeDb = {
    collection: () => ({
      aggregate: () => ({
        toArray: async () => [
          {
            items: [
              {
                _id: new ObjectId('000000000000000000001901'),
                slug: 'sajek-slow-high',
                title: 'Sajek, Slow and High',
                titleBn: 'সাজেক',
                description: 'A calm journey above the clouds with time to slow down.',
                descriptionBn: 'মেঘের ওপরে একটি শান্ত ভ্রমণ।',
                destination: 'Sajek',
                durationDays: Long.fromNumber(3),
                difficulty: 'easy',
                startingPrice: { amount: Long.fromNumber(8900), currency: 'BDT' },
                coverMediaId: null,
                nextDeparture: null,
              },
            ],
            count: [{ total: 1 }],
          },
        ],
      }),
    }),
  };
  const filters = normalizeCatalogQuery(catalogQuerySchema.parse({ lang: 'bn' }));
  const result = await listPublicPackages(fakeDb as never, filters, new Date('2026-12-14T00:00:00.000Z'));
  assert.equal(result.total, 1);
  assert.equal(result.packages[0]?.title, 'সাজেক');
  assert.equal(result.packages[0]?.startingPrice.amount, 8900);
  assert.equal(result.packages[0]?.tag, 'Easy going');
  assert.deepEqual(result.packages[0]?.availability, { status: 'not_open', seatsLeft: 0 });
});
