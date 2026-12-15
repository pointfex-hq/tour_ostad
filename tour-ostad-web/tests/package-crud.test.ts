import assert from 'node:assert/strict';
import test from 'node:test';
import { Long, ObjectId } from 'mongodb';
import { createPackage, updatePackage } from '../lib/packages/package-repository';
import { packagePublishBlockers } from '../lib/packages/package-publish';
import { packageCreateSchema, packageUpdateSchema } from '../lib/packages/package-validation';
import { requireAdminActor } from '../lib/server/admin-actor';
import { issueAccessToken } from '../lib/server/access-token';
import { resetEnvCache } from '../lib/server/env';
import type { Db } from 'mongodb';

const validInput = {
  slug: 'bandarban-cloud-lines',
  title: 'Bandarban Cloud Lines',
  titleBn: 'বান্দরবান ক্লাউড লাইনস',
  description: 'A carefully planned three-day hill journey through Bandarban.',
  descriptionBn: null,
  destination: 'Bandarban',
  durationDays: 3,
  difficulty: 'moderate' as const,
  startingPrice: 9500,
  inclusions: ['Transport', 'Accommodation'],
  exclusions: ['Personal expenses'],
  faq: [{ question: 'Is a guide included?', answer: 'Yes, a local guide is included.' }],
  coverMediaId: null,
  galleryMediaIds: [],
};

test('validates package creation and rejects unsafe fields', () => {
  assert.equal(packageCreateSchema.parse(validInput).slug, validInput.slug);
  assert.equal(packageCreateSchema.safeParse({ ...validInput, slug: 'Not A Slug' }).success, false);
  assert.equal(packageCreateSchema.safeParse({ ...validInput, startingPrice: 10.5 }).success, false);
  assert.equal(packageUpdateSchema.safeParse({}).success, false);
});

test('reports every missing publish requirement', () => {
  assert.deepEqual(
    packagePublishBlockers({
      title: '',
      description: '',
      startingPrice: undefined,
      itineraryDays: 0,
      approvedDepartures: 0,
      priceTiers: 0,
    }),
    ['title', 'description', 'startingPrice', 'itinerary', 'departure', 'priceTiers'],
  );
  assert.deepEqual(
    packagePublishBlockers({
      title: 'Ready package',
      description: 'Ready description',
      startingPrice: 100,
      itineraryDays: 1,
      approvedDepartures: 1,
      priceTiers: 3,
    }),
    [],
  );
});

test('requires a signed session and a stored administrator role', async () => {
  const request = new Request('http://localhost/api/v1/admin/packages', {
    headers: { 'x-actor-role': 'admin', 'x-actor-id': 'admin-demo' },
  });
  await assert.rejects(requireAdminActor(request), { status: 401 });
  await assert.rejects(requireAdminActor(new Request(request.url)), { status: 401 });
  const previous = process.env.ACCESS_TOKEN_SECRET;
  process.env.ACCESS_TOKEN_SECRET = 'test-only-'.repeat(5);
  resetEnvCache();
  try {
    const id = new ObjectId().toHexString();
    const token = issueAccessToken(id, new ObjectId().toHexString());
    const authenticated = new Request(request.url, { headers: { authorization: `Bearer ${token}` } });
    let role = 'Customer';
    const db = async () => ({ collection: () => ({
      findOne: async () => ({}), distinct: async () => [role],
    }) }) as unknown as Db;
    await assert.rejects(requireAdminActor(authenticated, db), { status: 403 });
    role = 'Admin';
    assert.deepEqual(await requireAdminActor(authenticated, db), { id, role: 'admin' });
  } finally {
    if (previous === undefined) delete process.env.ACCESS_TOKEN_SECRET;
    else process.env.ACCESS_TOKEN_SECRET = previous;
    resetEnvCache();
  }
});

test('creates a draft package using exact BSON numeric values', async () => {
  const insertedId = new ObjectId('000000000000000000001999');
  let stored: Record<string, unknown> | null = null;
  const collection = {
    insertOne: async (document: Record<string, unknown>) => {
      stored = { ...document, _id: insertedId };
      return { insertedId };
    },
    findOne: async () => stored,
  };
  const fakeDb = { collection: () => collection };
  const created = await createPackage(
    fakeDb as never,
    validInput,
    new Date('2026-12-14T08:00:00.000Z'),
  );

  assert.equal(created.status, 'Draft');
  assert.equal(created.startingPrice.amount, 9500);
  const saved = stored as unknown as {
    startingPrice: { amount: unknown };
    durationDays: unknown;
  };
  assert.ok(saved.startingPrice.amount instanceof Long);
  assert.ok(saved.durationDays instanceof Long);
});

test('does not allow an archived package to be edited', async () => {
  const fakeDb = {
    collection: () => ({
      updateOne: async () => ({ matchedCount: 0 }),
      countDocuments: async () => 1,
    }),
  };
  await assert.rejects(
    updatePackage(
      fakeDb as never,
      '000000000000000000001999',
      { title: 'Updated title' },
    ),
    /Archived packages cannot be edited/,
  );
});
