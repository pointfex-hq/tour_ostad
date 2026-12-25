import assert from 'node:assert/strict';
import test from 'node:test';
import { Int32, Long, ObjectId } from 'mongodb';
import { COLLECTIONS } from '../lib/db/collection-names';
import { buildDemoSeedData, DEMO_IDS } from '../lib/db/seeds/demo-data';
import { seedDemoData } from '../lib/db/seeds/seed-demo-data';

function batch(name: string) {
  const value = buildDemoSeedData(new Date('2026-12-14T06:00:00.000Z')).find(
    (item) => item.collection === name,
  );
  if (!value) throw new Error(`Missing demo seed batch: ${name}`);
  return value;
}

test('seeds a user for every supported role', () => {
  const roles = batch(COLLECTIONS.roles).documents.map((item) => item.name);
  assert.deepEqual(roles, ['Admin', 'TourManager', 'Guide', 'Staff', 'Customer']);
  assert.equal(batch(COLLECTIONS.users).documents.length, roles.length);
  assert.equal(batch(COLLECTIONS.userRoles).documents.length, roles.length);
});

test('provides published, draft, available, limited, and sold-out catalog scenarios', () => {
  const packages = batch(COLLECTIONS.packages).documents;
  assert.ok(packages.some((item) => item.status === 'Published'));
  assert.ok(packages.some((item) => item.status === 'Draft'));

  const departures = batch(COLLECTIONS.departures).documents;
  const seatsLeft = departures.map(
    (item) => (item.capacity as Int32).valueOf() - (item.confirmedSeats as Int32).valueOf(),
  );
  assert.ok(seatsLeft.some((value) => value === 0), 'sold-out departure missing');
  assert.ok(seatsLeft.some((value) => value > 0 && value <= 2), 'limited departure missing');
  assert.ok(seatsLeft.some((value) => value > 2), 'available departure missing');
});

test('uses deterministic IDs and exact BSON numeric types', () => {
  const first = buildDemoSeedData(new Date('2026-12-14T06:00:00.000Z'));
  const second = buildDemoSeedData(new Date('2026-12-14T07:00:00.000Z'));
  assert.deepEqual(
    first.flatMap((item) => item.documents.map((document) => (document._id as ObjectId).toHexString())),
    second.flatMap((item) => item.documents.map((document) => (document._id as ObjectId).toHexString())),
  );

  const packageDocument = batch(COLLECTIONS.packages).documents[0];
  assert.ok(packageDocument.startingPrice.amount instanceof Long);
  assert.ok(packageDocument.durationDays instanceof Int32);
  assert.equal((packageDocument._id as ObjectId).toHexString(), DEMO_IDS.packages.sajek.toHexString());
});

test('maintains valid references between seeded packages, departures, and bookings', () => {
  const packageIds = new Set(
    batch(COLLECTIONS.packages).documents.map((item) => (item._id as ObjectId).toHexString()),
  );
  const departures = batch(COLLECTIONS.departures).documents;
  const departureIds = new Set(departures.map((item) => (item._id as ObjectId).toHexString()));

  for (const departure of departures) {
    assert.ok(packageIds.has((departure.packageId as ObjectId).toHexString()));
  }
  for (const booking of batch(COLLECTIONS.bookings).documents) {
    assert.ok(packageIds.has((booking.packageId as ObjectId).toHexString()));
    assert.ok(departureIds.has((booking.departureId as ObjectId).toHexString()));
  }
});

test('upserts demo records without deleting unrelated data', async () => {
  const calls: Array<{ name: string; operations: unknown[] }> = [];
  const fakeDb = {
    collection: (name: string) => ({
      bulkWrite: async (operations: unknown[]) => {
        calls.push({ name, operations });
        return { matchedCount: 0, upsertedCount: operations.length };
      },
    }),
  };

  const result = await seedDemoData(fakeDb as never, {
    environment: 'test',
    now: new Date('2026-12-14T06:00:00.000Z'),
  });

  assert.equal(calls.length, result.collections.length);
  assert.equal(
    calls.reduce((total, item) => total + item.operations.length, 0),
    result.totalDocuments,
  );
  assert.ok(!('deleteMany' in fakeDb));
});

test('refuses to seed a production environment', async () => {
  await assert.rejects(
    seedDemoData({} as never, { environment: 'production' as never }),
    /restricted to development and test/,
  );
});
