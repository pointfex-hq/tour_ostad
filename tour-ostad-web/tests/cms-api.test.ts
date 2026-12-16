import assert from 'node:assert/strict';
import test from 'node:test';
import { ObjectId } from 'mongodb';
import {
  createCmsContent,
  getPublicCmsContent,
  updateCmsContent,
} from '../lib/cms/cms-repository';
import { cmsCreateSchema } from '../lib/cms/cms-validation';
import { ApiError } from '../lib/server/api-envelope';
import { buildOpenApiSpec } from '../lib/server/openapi';

type Stored = Record<string, unknown> & { _id: ObjectId };

function same(left: unknown, right: unknown): boolean {
  if (left instanceof ObjectId && right instanceof ObjectId) return left.equals(right);
  return left === right;
}

function matches(document: Stored, query: Record<string, unknown>): boolean {
  return Object.entries(query).every(([key, expected]) => {
    if (key === '$and') return (expected as Record<string, unknown>[]).every((entry) => matches(document, entry));
    if (key === '$or') return (expected as Record<string, unknown>[]).some((entry) => matches(document, entry));
    const actual = document[key];
    if (expected && typeof expected === 'object' && !(expected instanceof ObjectId)) {
      const operator = expected as Record<string, unknown>;
      if ('$exists' in operator) return Boolean(actual !== undefined) === Boolean(operator.$exists);
      if ('$lte' in operator) return actual instanceof Date && actual <= (operator.$lte as Date);
      if ('$gt' in operator) return actual instanceof Date && actual > (operator.$gt as Date);
    }
    return same(actual, expected);
  });
}

function createFakeDb(initial: Stored[] = []) {
  const documents = initial;
  const collection = {
    insertOne: async (document: Record<string, unknown>) => {
      const insertedId = new ObjectId();
      documents.push({ ...document, _id: insertedId });
      return { insertedId };
    },
    findOne: async (query: Record<string, unknown>) => documents.find((document) => matches(document, query)) ?? null,
    findOneAndUpdate: async (
      query: Record<string, unknown>,
      update: Record<string, Record<string, unknown>>,
    ) => {
      const document = documents.find((candidate) => matches(candidate, query));
      if (!document) return null;
      Object.assign(document, update.$set ?? {});
      for (const [key, amount] of Object.entries(update.$inc ?? {})) {
        document[key] = Number(document[key]) + Number(amount);
      }
      for (const [key, value] of Object.entries(update.$push ?? {})) {
        const array = (document[key] as unknown[]) ?? [];
        array.push(value);
        document[key] = array;
      }
      return document;
    },
    find: (query: Record<string, unknown>) => {
      let selected = documents.filter((document) => matches(document, query));
      const cursor = {
        sort: () => cursor,
        skip: (count: number) => {
          selected = selected.slice(count);
          return cursor;
        },
        limit: (count: number) => {
          selected = selected.slice(0, count);
          return cursor;
        },
        toArray: async () => selected,
      };
      return cursor;
    },
    countDocuments: async (query: Record<string, unknown>) => documents.filter((document) => matches(document, query)).length,
  };
  return { db: { collection: () => collection }, documents };
}

const baseContent = {
  slug: 'faq',
  contentType: 'FAQ' as const,
  language: 'en' as const,
  title: 'Frequently asked questions',
  body: 'What should I bring? Comfortable shoes and a reusable bottle.',
  status: 'Draft' as const,
  mediaIds: [],
  altText: null,
  targetUrl: null,
  displayOrder: 0,
  startsAt: null,
  endsAt: null,
};

test('published homepage hero content is available through the public CMS read', async () => {
  const fake = createFakeDb();
  const body = JSON.stringify({ content: { heroEyebrow: 'A new journey starts here' } });
  await createCmsContent(fake.db as never, {
    ...baseContent,
    slug: 'homepage-hero',
    contentType: 'Home',
    title: 'Homepage hero',
    body,
    status: 'Published',
  });

  const published = await getPublicCmsContent(fake.db as never, 'homepage-hero', 'en');
  assert.equal(published.contentType, 'Home');
  assert.equal(published.body, body);
});

test('draft content is not public and publishing retains the prior version', async () => {
  const fake = createFakeDb();
  const created = await createCmsContent(fake.db as never, baseContent, new Date('2026-12-14T08:00:00Z'));
  assert.equal(created.version, 1);
  await assert.rejects(
    getPublicCmsContent(fake.db as never, 'faq', 'en'),
    (error: unknown) => error instanceof ApiError && error.code === 'NOT_FOUND',
  );

  const published = await updateCmsContent(
    fake.db as never,
    'faq',
    'en',
    { status: 'Published' },
    new Date('2026-12-14T09:00:00Z'),
  );
  assert.equal(published.version, 2);
  assert.equal(published.history.length, 1);
  assert.equal(published.history[0].version, 1);

  const publicContent = await getPublicCmsContent(fake.db as never, 'faq', 'en', new Date('2026-12-14T10:00:00Z'));
  assert.equal(publicContent.slug, 'faq');
  assert.equal('history' in publicContent, false);
  assert.equal('status' in publicContent, false);
});

test('publishing a banner requires approved media and alt text', async () => {
  const fake = createFakeDb();
  await assert.rejects(
    createCmsContent(fake.db as never, {
      ...baseContent,
      slug: 'homepage-hero',
      contentType: 'Banner',
      status: 'Published',
    }),
    (error: unknown) => error instanceof ApiError && error.code === 'VALIDATION_ERROR',
  );
});

test('publishing rejects media that is not approved and public', async () => {
  const fake = createFakeDb();
  await assert.rejects(
    createCmsContent(fake.db as never, {
      ...baseContent,
      slug: 'homepage-hero',
      contentType: 'Banner',
      status: 'Published',
      mediaIds: [new ObjectId().toHexString()],
      altText: 'Travellers looking over the Sajek hills.',
    }),
    (error: unknown) => error instanceof ApiError && error.code === 'VALIDATION_ERROR' && /media/.test(error.message),
  );
});

test('expired published content is omitted from public reads', async () => {
  const fake = createFakeDb();
  await createCmsContent(fake.db as never, {
    ...baseContent,
    slug: 'seasonal-faq',
    status: 'Published',
    startsAt: '2026-12-01T00:00:00Z',
    endsAt: '2026-12-10T00:00:00Z',
  });
  await assert.rejects(
    getPublicCmsContent(fake.db as never, 'seasonal-faq', 'en', new Date('2026-12-14T00:00:00Z')),
    (error: unknown) => error instanceof ApiError && error.code === 'NOT_FOUND',
  );
});

test('CMS validation rejects HTML and unsafe target URLs', () => {
  const html = cmsCreateSchema.safeParse({ ...baseContent, body: '<script>alert(1)</script>' });
  const unsafeUrl = cmsCreateSchema.safeParse({ ...baseContent, targetUrl: 'javascript:alert(1)' });
  assert.equal(html.success, false);
  assert.equal(unsafeUrl.success, false);
});

test('OpenAPI exposes the integration-map CMS routes', () => {
  const paths = buildOpenApiSpec().paths as Record<string, unknown>;
  assert.ok(paths['/cms/public/{slug}']);
  assert.ok(paths['/admin/cms']);
  assert.ok(paths['/admin/cms/{slug}']);
});
