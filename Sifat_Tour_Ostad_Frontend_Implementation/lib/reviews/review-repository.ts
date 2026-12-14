import { Long, MongoServerError, ObjectId, type Db, type Document } from 'mongodb';
import { COLLECTIONS } from '../db/collection-names';
import { ApiError } from '../server/api-envelope';
import type { AdminReviewQuery, ReviewCreateInput, ReviewModerationInput } from './review-validation';

export type PublicReviewDto = {
  id: string;
  rating: number;
  title: string | null;
  body: string;
  publicDisplayName: string;
  mediaIds: string[];
  response: string | null;
  createdAt: string;
};

export type AdminReviewDto = PublicReviewDto & {
  bookingId: string;
  packageId: string;
  userId: string;
  status: 'Pending' | 'Published' | 'Hidden';
  moderationReason: string | null;
  moderatedBy: string | null;
  moderatedAt: string | null;
  respondedAt: string | null;
  respondedBy: string | null;
  updatedAt: string;
};

function id(value: string, entity: string): ObjectId {
  if (!ObjectId.isValid(value)) throw new ApiError('NOT_FOUND', `${entity} not found.`);
  return new ObjectId(value);
}

function numberValue(value: unknown): number {
  if (value instanceof Long) return value.toNumber();
  return Number(value);
}

function dateValue(value: unknown): string | null {
  return value instanceof Date ? value.toISOString() : null;
}

function publicDto(document: Document, allowedMediaIds?: ReadonlySet<string>): PublicReviewDto {
  const mediaIds = ((document.mediaIds as ObjectId[]) ?? []).map((mediaId) => mediaId.toHexString());
  return {
    id: (document._id as ObjectId).toHexString(),
    rating: numberValue(document.rating),
    title: typeof document.title === 'string' ? document.title : null,
    body: String(document.body),
    publicDisplayName: typeof document.publicDisplayName === 'string' ? document.publicDisplayName : 'Verified traveller',
    mediaIds: allowedMediaIds ? mediaIds.filter((mediaId) => allowedMediaIds.has(mediaId)) : mediaIds,
    response: typeof document.response === 'string' ? document.response : null,
    createdAt: dateValue(document.createdAt) ?? new Date(0).toISOString(),
  };
}

function adminDto(document: Document): AdminReviewDto {
  return {
    ...publicDto(document),
    bookingId: (document.bookingId as ObjectId).toHexString(),
    packageId: (document.packageId as ObjectId).toHexString(),
    userId: (document.userId as ObjectId).toHexString(),
    status: document.status as AdminReviewDto['status'],
    moderationReason: typeof document.moderationReason === 'string' ? document.moderationReason : null,
    moderatedBy: document.moderatedBy instanceof ObjectId ? document.moderatedBy.toHexString() : null,
    moderatedAt: dateValue(document.moderatedAt),
    respondedAt: dateValue(document.respondedAt),
    respondedBy: document.respondedBy instanceof ObjectId ? document.respondedBy.toHexString() : null,
    updatedAt: dateValue(document.updatedAt) ?? new Date(0).toISOString(),
  };
}

async function assertApprovedCustomerMedia(db: Db, mediaIds: readonly ObjectId[], userId: ObjectId) {
  if (mediaIds.length === 0) return;
  const count = await db.collection(COLLECTIONS.mediaAssets).countDocuments({
    _id: { $in: mediaIds },
    ownerUserId: userId,
    status: 'Approved',
    visibility: 'Public',
  });
  if (count !== mediaIds.length) {
    throw new ApiError('VALIDATION_ERROR', 'Review media is not available for publication.', {
      mediaIds: 'Use only your approved public media assets.',
    });
  }
}

export async function createReview(
  db: Db,
  bookingId: string,
  userId: ObjectId,
  input: ReviewCreateInput,
  now = new Date(),
): Promise<AdminReviewDto> {
  const booking = await db.collection(COLLECTIONS.bookings).findOne(
    { _id: id(bookingId, 'Booking') },
    { projection: { userId: 1, packageId: 1, status: 1 } },
  );
  if (!booking) throw new ApiError('NOT_FOUND', 'Booking not found.');
  if (!(booking.userId instanceof ObjectId) || !booking.userId.equals(userId)) {
    throw new ApiError('FORBIDDEN', 'You can review only your own booking.');
  }
  if (booking.status !== 'Completed') {
    throw new ApiError('CONFLICT', 'Only a completed booking can be reviewed.');
  }

  const mediaIds = input.mediaIds.map((value) => new ObjectId(value));
  await assertApprovedCustomerMedia(db, mediaIds, userId);
  const document: Document = {
    bookingId: booking._id,
    packageId: booking.packageId,
    userId,
    rating: input.rating,
    title: input.title ?? null,
    body: input.body,
    publicDisplayName: input.publicDisplayName ?? 'Verified traveller',
    mediaIds,
    status: 'Pending',
    moderatedBy: null,
    moderatedAt: null,
    moderationReason: null,
    response: null,
    respondedBy: null,
    respondedAt: null,
    createdAt: now,
    updatedAt: now,
  };
  try {
    const result = await db.collection(COLLECTIONS.reviews).insertOne(document);
    return adminDto({ ...document, _id: result.insertedId });
  } catch (error) {
    if (error instanceof MongoServerError && error.code === 11000) {
      throw new ApiError('CONFLICT', 'This booking already has a review.');
    }
    throw error;
  }
}

export async function listPublicReviews(
  db: Db,
  packageId: string,
  page: number,
  pageSize: number,
): Promise<{ reviews: PublicReviewDto[]; average: number | null; count: number; page: number; pageSize: number; totalPages: number }> {
  const packageObjectId = id(packageId, 'Package');
  const packageExists = await db.collection(COLLECTIONS.packages).findOne(
    { _id: packageObjectId, status: 'Published' },
    { projection: { _id: 1 } },
  );
  if (!packageExists) throw new ApiError('NOT_FOUND', 'Package not found.');

  const query = { packageId: packageObjectId, status: 'Published' };
  const collection = db.collection(COLLECTIONS.reviews);
  const skip = (page - 1) * pageSize;
  const [documents, aggregate] = await Promise.all([
    collection.find(query).sort({ createdAt: -1 }).skip(skip).limit(pageSize).toArray(),
    collection.aggregate<{ _id: null; average: number; count: number }>([
      { $match: query },
      { $group: { _id: null, average: { $avg: '$rating' }, count: { $sum: 1 } } },
    ]).toArray(),
  ]);
  const candidateMediaIds = documents.flatMap((document) => (document.mediaIds as ObjectId[] | undefined) ?? []);
  const publicMedia = candidateMediaIds.length === 0
    ? []
    : await db.collection(COLLECTIONS.mediaAssets).find({
        _id: { $in: candidateMediaIds },
        status: 'Approved',
        visibility: 'Public',
      }).toArray();
  const allowedMediaIds = new Set(publicMedia.map((media) => (media._id as ObjectId).toHexString()));
  const summary = aggregate[0];
  const count = summary?.count ?? 0;
  return {
    reviews: documents.map((document) => publicDto(document, allowedMediaIds)),
    average: summary ? Math.round(summary.average * 10) / 10 : null,
    count,
    page,
    pageSize,
    totalPages: count === 0 ? 0 : Math.ceil(count / pageSize),
  };
}

export async function listAdminReviews(
  db: Db,
  filters: AdminReviewQuery,
): Promise<{ reviews: AdminReviewDto[]; total: number; page: number; pageSize: number; totalPages: number }> {
  const query: Document = {};
  if (filters.status) query.status = filters.status;
  if (filters.packageId) query.packageId = new ObjectId(filters.packageId);
  if (filters.rating) query.rating = filters.rating;
  const collection = db.collection(COLLECTIONS.reviews);
  const skip = (filters.page - 1) * filters.pageSize;
  const [documents, total] = await Promise.all([
    collection.find(query).sort({ createdAt: -1 }).skip(skip).limit(filters.pageSize).toArray(),
    collection.countDocuments(query),
  ]);
  return {
    reviews: documents.map(adminDto),
    total,
    page: filters.page,
    pageSize: filters.pageSize,
    totalPages: total === 0 ? 0 : Math.ceil(total / filters.pageSize),
  };
}

export async function moderateReview(
  db: Db,
  reviewId: string,
  moderatorId: ObjectId,
  input: ReviewModerationInput,
  now = new Date(),
): Promise<AdminReviewDto> {
  const updated = await db.collection(COLLECTIONS.reviews).findOneAndUpdate(
    { _id: id(reviewId, 'Review') },
    {
      $set: {
        status: input.status,
        moderationReason: input.reason ?? null,
        moderatedBy: moderatorId,
        moderatedAt: now,
        updatedAt: now,
      },
    },
    { returnDocument: 'after' },
  );
  if (!updated) throw new ApiError('NOT_FOUND', 'Review not found.');
  return adminDto(updated);
}

export async function respondToReview(
  db: Db,
  reviewId: string,
  response: string,
  responderId: ObjectId,
  now = new Date(),
): Promise<AdminReviewDto> {
  const updated = await db.collection(COLLECTIONS.reviews).findOneAndUpdate(
    { _id: id(reviewId, 'Review'), status: 'Published' },
    { $set: { response, respondedBy: responderId, respondedAt: now, updatedAt: now } },
    { returnDocument: 'after' },
  );
  if (updated) return adminDto(updated);
  const existing = await db.collection(COLLECTIONS.reviews).findOne({ _id: id(reviewId, 'Review') }, { projection: { status: 1 } });
  if (!existing) throw new ApiError('NOT_FOUND', 'Review not found.');
  throw new ApiError('CONFLICT', 'Only a published review can receive a public response.');
}
