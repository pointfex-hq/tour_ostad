import assert from 'node:assert/strict';
import test from 'node:test';
import { Long, ObjectId } from 'mongodb';
import { createPackage, restorePackage, updatePackage } from '../lib/packages/package-repository';
import { packagePublishBlockers } from '../lib/packages/package-publish';
import {
  packageCreateSchema,
  packageCreationSchema,
  packageUpdateSchema,
} from '../lib/packages/package-validation';
import { requireAdminActor } from '../lib/server/admin-actor';
import { issueAccessToken } from '../lib/server/access-token';
import { resetEnvCache } from '../lib/server/env';
import { buildOpenApiSpec } from '../lib/server/openapi';
import type { Db } from 'mongodb';

const validInput = {
  slug: 'bandarban-cloud-lines',
  title: 'Bandarban Cloud Lines',
  titleBn: 'বান্দরবান ক্লাউড লাইনস',
  tag: 'Cloud escape',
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
  assert.equal(
    packageCreateSchema.safeParse({
      ...validInput,
      description: Array.from({ length: 501 }, () => 'word').join(' '),
    }).success,
    false,
  );
  assert.equal(
    packageCreateSchema.safeParse({
      ...validInput,
      description: Array.from({ length: 500 }, () => 'word').join(' '),
    }).success,
    true,
  );
});

test('requires a complete itinerary and dates matching the package duration', () => {
  const request = {
    ...validInput,
    departure: {
      startDate: '2099-01-01',
      endDate: '2099-01-03',
      meetingPoint: 'Dhanmondi, Dhaka',
      capacity: 20,
      prices: { adult: 9500, child: 6500, infant: 0 },
    },
    itinerary: Array.from({ length: 3 }, (_, index) => ({
      title: `Day ${index + 1} plan`,
      body: 'Meet the guide and explore the destination together.',
      location: 'Bandarban',
    })),
  };
  assert.equal(packageCreationSchema.safeParse(request).success, true);
  assert.equal(
    packageCreationSchema.safeParse({ ...request, itinerary: request.itinerary.slice(0, 2) }).success,
    false,
  );
  assert.equal(
    packageCreationSchema.safeParse({
      ...request,
      departure: { ...request.departure, endDate: '2099-01-02' },
    }).success,
    false,
  );
  assert.equal(
    packageCreationSchema.safeParse({
      ...validInput,
      durationDays: 1,
      departure: {
        ...request.departure,
        startDate: '2099-01-01',
        endDate: '2099-01-01',
      },
      itinerary: [{
        title: 'Day 1 plan',
        body: 'Meet the guide and explore the destination together.',
        location: 'Bandarban',
      }],
    }).success,
    true,
  );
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
  assert.equal(created.tag, 'Cloud escape');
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

test('restores archived packages to unpublished Draft and publishes the restore API contract', async () => {
  const id = new ObjectId('000000000000000000001998');
  const now = new Date('2026-12-16T12:00:00.000Z');
  const stored = {
    _id: id,
    slug: 'archived-tour',
    title: 'Archived Tour',
    titleBn: null,
    tag: 'Easy escape',
    description: 'A complete tour description with enough detail.',
    descriptionBn: null,
    destination: 'Bandarban',
    durationDays: Long.fromNumber(2),
    difficulty: 'easy',
    confirmationMode: 'AdminApproval',
    status: 'Archived',
    startingPrice: { amount: Long.fromNumber(2500), currency: 'BDT' },
    inclusions: [],
    exclusions: [],
    terms: null,
    cancellationPolicy: null,
    faq: [],
    coverMediaId: null,
    galleryMediaIds: [],
    publishedAt: new Date('2026-10-01T00:00:00.000Z'),
    archivedAt: new Date('2026-12-01T00:00:00.000Z'),
    createdAt: now,
    updatedAt: now,
  };
  const collection = {
    updateOne: async (filter: { _id: ObjectId; status: string }, update: { $set: Record<string, unknown> }) => {
      if (!stored._id.equals(filter._id) || stored.status !== filter.status) return { matchedCount: 0 };
      Object.assign(stored, update.$set);
      return { matchedCount: 1 };
    },
    findOne: async () => stored,
  };
  const restored = await restorePackage(
    { collection: () => collection } as never,
    id.toHexString(),
    now,
  );
  assert.equal(restored.status, 'Draft');
  assert.equal(restored.archivedAt, null);
  assert.equal(restored.publishedAt, null);
  assert.equal(stored.status, 'Draft');
  await assert.rejects(
    restorePackage({ collection: () => collection } as never, id.toHexString(), now),
    /Only archived packages can be restored/,
  );

  const paths = buildOpenApiSpec().paths as Record<string, { post?: { operationId?: string } }>;
  assert.equal(paths['/admin/packages/{packageId}/restore']?.post?.operationId, 'restoreArchivedPackage');
});
