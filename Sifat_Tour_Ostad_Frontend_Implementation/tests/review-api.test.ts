import assert from 'node:assert/strict';
import test from 'node:test';
import { Long, ObjectId } from 'mongodb';
import { COLLECTIONS } from '../lib/db/collection-names';
import { createReview, listPublicReviews, moderateReview, respondToReview } from '../lib/reviews/review-repository';
import { reviewModerationSchema } from '../lib/reviews/review-validation';
import { ApiError } from '../lib/server/api-envelope';
import { buildOpenApiSpec } from '../lib/server/openapi';

type Stored = Record<string, unknown> & { _id: ObjectId };

function equal(left: unknown, right: unknown): boolean {
  if (left instanceof ObjectId && right instanceof ObjectId) return left.equals(right);
  return left === right;
}

function matches(document: Stored, query: Record<string, unknown>): boolean {
  return Object.entries(query).every(([key, expected]) => {
    const actual = document[key];
    if (expected && typeof expected === 'object' && !(expected instanceof ObjectId)) {
      const operator = expected as Record<string, unknown>;
      if ('$in' in operator) return (operator.$in as unknown[]).some((value) => equal(actual, value));
    }
    return equal(actual, expected);
  });
}

function fakeDb(seed: Partial<Record<string, Stored[]>>) {
  const data: Record<string, Stored[]> = {
    [COLLECTIONS.bookings]: [],
    [COLLECTIONS.packages]: [],
    [COLLECTIONS.reviews]: [],
    [COLLECTIONS.mediaAssets]: [],
    ...seed,
  };
  return {
    db: {
      collection: (name: string) => {
        const documents = data[name] ?? [];
        return {
          findOne: async (query: Record<string, unknown>) => documents.find((document) => matches(document, query)) ?? null,
          insertOne: async (document: Record<string, unknown>) => {
            const insertedId = new ObjectId();
            documents.push({ ...document, _id: insertedId });
            return { insertedId };
          },
          countDocuments: async (query: Record<string, unknown>) => documents.filter((document) => matches(document, query)).length,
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
          aggregate: (pipeline: Array<Record<string, Record<string, unknown>>>) => ({
            toArray: async () => {
              const query = pipeline[0].$match ?? {};
              const selected = documents.filter((document) => matches(document, query));
              if (selected.length === 0) return [];
              const total = selected.reduce((sum, document) => {
                const rating = document.rating instanceof Long ? document.rating.toNumber() : Number(document.rating);
                return sum + rating;
              }, 0);
              return [{ _id: null, average: total / selected.length, count: selected.length }];
            },
          }),
          findOneAndUpdate: async (query: Record<string, unknown>, update: { $set: Record<string, unknown> }) => {
            const document = documents.find((candidate) => matches(candidate, query));
            if (!document) return null;
            Object.assign(document, update.$set);
            return document;
          },
        };
      },
    },
    data,
  };
}

function completedBooking(userId: ObjectId, packageId: ObjectId, status = 'Completed'): Stored {
  return { _id: new ObjectId(), userId, packageId, status };
}

function reviewDocument(packageId: ObjectId, status: 'Pending' | 'Published' | 'Hidden', rating: number): Stored {
  return {
    _id: new ObjectId(), bookingId: new ObjectId(), packageId, userId: new ObjectId(), rating,
    title: null, body: `A ${rating}-star trip review with enough text.`, publicDisplayName: 'Verified traveller',
    mediaIds: [], status, moderatedBy: null, moderatedAt: null, moderationReason: null, response: null,
    respondedBy: null, respondedAt: null, createdAt: new Date('2026-12-14T08:00:00Z'), updatedAt: new Date('2026-12-14T08:00:00Z'),
  };
}

test('own completed booking creates a pending review', async () => {
  const userId = new ObjectId();
  const packageId = new ObjectId();
  const booking = completedBooking(userId, packageId);
  const fake = fakeDb({ [COLLECTIONS.bookings]: [booking] });
  const review = await createReview(fake.db as never, booking._id.toHexString(), userId, {
    rating: 4, body: 'A thoughtful and well organized tour.', publicDisplayName: 'M. Ahmed', mediaIds: [],
  });
  assert.equal(review.status, 'Pending');
  assert.equal(review.bookingId, booking._id.toHexString());
  assert.equal(fake.data[COLLECTIONS.reviews].length, 1);
});

test('non-completed and another customer booking are rejected', async () => {
  const ownerId = new ObjectId();
  const booking = completedBooking(ownerId, new ObjectId(), 'Confirmed');
  const fake = fakeDb({ [COLLECTIONS.bookings]: [booking] });
  await assert.rejects(
    createReview(fake.db as never, booking._id.toHexString(), ownerId, { rating: 4, body: 'Not completed yet review text.', mediaIds: [] }),
    (error: unknown) => error instanceof ApiError && error.code === 'CONFLICT',
  );
  booking.status = 'Completed';
  await assert.rejects(
    createReview(fake.db as never, booking._id.toHexString(), new ObjectId(), { rating: 4, body: 'Another customer review text.', mediaIds: [] }),
    (error: unknown) => error instanceof ApiError && error.code === 'FORBIDDEN',
  );
});

test('public reviews exclude pending and hidden ratings from the aggregate', async () => {
  const packageId = new ObjectId();
  const reviews = [
    reviewDocument(packageId, 'Published', 4), reviewDocument(packageId, 'Published', 5),
    reviewDocument(packageId, 'Pending', 1), reviewDocument(packageId, 'Hidden', 1),
  ];
  const fake = fakeDb({
    [COLLECTIONS.packages]: [{ _id: packageId, status: 'Published' }],
    [COLLECTIONS.reviews]: reviews,
  });
  const result = await listPublicReviews(fake.db as never, packageId.toHexString(), 1, 10);
  assert.equal(result.reviews.length, 2);
  assert.equal(result.average, 4.5);
  assert.equal(result.count, 2);
  assert.equal('bookingId' in result.reviews[0], false);
  assert.equal('userId' in result.reviews[0], false);
});

test('moderation changes state without rewriting customer content', async () => {
  const document = reviewDocument(new ObjectId(), 'Pending', 4);
  const originalBody = document.body;
  const fake = fakeDb({ [COLLECTIONS.reviews]: [document] });
  const moderated = await moderateReview(fake.db as never, document._id.toHexString(), new ObjectId(), {
    status: 'Published', reason: null,
  });
  assert.equal(moderated.status, 'Published');
  assert.equal(moderated.rating, 4);
  assert.equal(moderated.body, originalBody);
  assert.equal(reviewModerationSchema.safeParse({ status: 'Hidden' }).success, false);
});

test('public reply is allowed only after publication', async () => {
  const document = reviewDocument(new ObjectId(), 'Pending', 5);
  const fake = fakeDb({ [COLLECTIONS.reviews]: [document] });
  await assert.rejects(
    respondToReview(fake.db as never, document._id.toHexString(), 'Thank you for travelling with us.', new ObjectId()),
    (error: unknown) => error instanceof ApiError && error.code === 'CONFLICT',
  );
  document.status = 'Published';
  const responderId = new ObjectId();
  const responded = await respondToReview(fake.db as never, document._id.toHexString(), 'Thank you for travelling with us.', responderId);
  assert.equal(responded.response, 'Thank you for travelling with us.');
  assert.equal(responded.respondedBy, responderId.toHexString());
});

test('OpenAPI exposes every review endpoint', () => {
  const paths = buildOpenApiSpec().paths as Record<string, unknown>;
  assert.ok(paths['/packages/{packageId}/reviews']);
  assert.ok(paths['/bookings/{bookingId}/review']);
  assert.ok(paths['/admin/reviews']);
  assert.ok(paths['/admin/reviews/{reviewId}/moderation']);
  assert.ok(paths['/admin/reviews/{reviewId}/respond']);
});
