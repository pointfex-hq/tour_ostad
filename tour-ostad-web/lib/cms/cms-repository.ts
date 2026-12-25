import { MongoServerError, ObjectId, type Db, type Document } from 'mongodb';
import { COLLECTIONS } from '../db/collection-names';
import { ApiError } from '../server/api-envelope';
import type { CmsCreateInput, CmsListQuery, CmsUpdateInput } from './cms-validation';

export type CmsContentDto = {
  id: string;
  slug: string;
  contentType: 'Page' | 'Banner' | 'FAQ' | 'Terms' | 'About' | 'Home';
  language: 'en' | 'bn';
  title: string;
  body: string;
  status: 'Draft' | 'Published' | 'Archived';
  version: number;
  mediaIds: string[];
  altText: string | null;
  targetUrl: string | null;
  displayOrder: number;
  startsAt: string | null;
  endsAt: string | null;
  publishedAt: string | null;
  archivedAt: string | null;
  history: Array<{ version: number; status: string; createdAt: string }>;
  createdAt: string;
  updatedAt: string;
};

export type PublicCmsContentDto = Omit<CmsContentDto, 'history' | 'status' | 'archivedAt'>;

function dateString(value: unknown): string | null {
  return value instanceof Date ? value.toISOString() : null;
}

function toDto(document: Document): CmsContentDto {
  return {
    id: (document._id as ObjectId).toHexString(),
    slug: String(document.slug),
    contentType: document.contentType as CmsContentDto['contentType'],
    language: document.language as CmsContentDto['language'],
    title: String(document.title),
    body: String(document.body),
    status: document.status as CmsContentDto['status'],
    version: Number(document.version),
    mediaIds: ((document.mediaIds as ObjectId[]) ?? []).map((id) => id.toHexString()),
    altText: typeof document.altText === 'string' ? document.altText : null,
    targetUrl: typeof document.targetUrl === 'string' ? document.targetUrl : null,
    displayOrder: Number(document.displayOrder ?? 0),
    startsAt: dateString(document.startsAt),
    endsAt: dateString(document.endsAt),
    publishedAt: dateString(document.publishedAt),
    archivedAt: dateString(document.archivedAt),
    history: ((document.history as Document[]) ?? []).map((entry) => ({
      version: Number(entry.version),
      status: String(entry.status),
      createdAt: dateString(entry.createdAt) ?? new Date(0).toISOString(),
    })),
    createdAt: dateString(document.createdAt) ?? new Date(0).toISOString(),
    updatedAt: dateString(document.updatedAt) ?? new Date(0).toISOString(),
  };
}

function publicDto(document: Document): PublicCmsContentDto {
  const { history: _history, status: _status, archivedAt: _archivedAt, ...content } = toDto(document);
  return content;
}

function assertPublishable(content: {
  contentType: string;
  mediaIds: readonly unknown[];
  altText: string | null;
  startsAt: string | Date | null;
  endsAt: string | Date | null;
}) {
  if (content.contentType === 'Banner' && content.mediaIds.length === 0) {
    throw new ApiError('VALIDATION_ERROR', 'A banner requires an approved media asset.', {
      mediaIds: 'Select at least one approved media asset before publishing.',
    });
  }
  if (content.contentType === 'Banner' && !content.altText?.trim()) {
    throw new ApiError('VALIDATION_ERROR', 'A banner requires alternative text.', {
      altText: 'Add meaningful alternative text before publishing.',
    });
  }
  if (content.startsAt && content.endsAt && new Date(content.endsAt) <= new Date(content.startsAt)) {
    throw new ApiError('VALIDATION_ERROR', 'The CMS schedule is invalid.', {
      endsAt: 'End time must be after start time.',
    });
  }
}

async function assertApprovedPublicMedia(db: Db, mediaIds: readonly ObjectId[]) {
  if (mediaIds.length === 0) return;
  const approvedCount = await db.collection(COLLECTIONS.mediaAssets).countDocuments({
    _id: { $in: mediaIds },
    status: 'Approved',
    visibility: 'Public',
  });
  if (approvedCount !== mediaIds.length) {
    throw new ApiError('VALIDATION_ERROR', 'CMS content references unavailable media.', {
      mediaIds: 'Every published media asset must be approved and public.',
    });
  }
}

function translateDuplicate(error: unknown): never {
  if (error instanceof MongoServerError && error.code === 11000) {
    throw new ApiError('CONFLICT', 'CMS content already exists for this slug and language.');
  }
  throw error;
}

export async function createCmsContent(db: Db, input: CmsCreateInput, now = new Date()): Promise<CmsContentDto> {
  const mediaIds = input.mediaIds.map((id) => new ObjectId(id));
  if (input.status === 'Published') {
    assertPublishable({
      ...input,
      altText: input.altText ?? null,
      startsAt: input.startsAt ?? null,
      endsAt: input.endsAt ?? null,
    });
    await assertApprovedPublicMedia(db, mediaIds);
  }
  const document: Document = {
    slug: input.slug,
    contentType: input.contentType,
    language: input.language,
    title: input.title,
    body: input.body,
    status: input.status,
    version: 1,
    mediaIds,
    altText: input.altText ?? null,
    targetUrl: input.targetUrl ?? null,
    displayOrder: input.displayOrder,
    startsAt: input.startsAt ? new Date(input.startsAt) : null,
    endsAt: input.endsAt ? new Date(input.endsAt) : null,
    publishedAt: input.status === 'Published' ? now : null,
    archivedAt: input.status === 'Archived' ? now : null,
    history: [],
    createdAt: now,
    updatedAt: now,
  };
  try {
    const result = await db.collection(COLLECTIONS.cmsContent).insertOne(document);
    return toDto({ ...document, _id: result.insertedId });
  } catch (error) {
    return translateDuplicate(error);
  }
}

export async function listCmsContent(
  db: Db,
  filters: CmsListQuery,
): Promise<{ content: CmsContentDto[]; page: number; pageSize: number; total: number; totalPages: number }> {
  const query: Document = {};
  if (filters.contentType) query.contentType = filters.contentType;
  if (filters.status) query.status = filters.status;
  if (filters.language) query.language = filters.language;
  const collection = db.collection(COLLECTIONS.cmsContent);
  const skip = (filters.page - 1) * filters.pageSize;
  const [documents, total] = await Promise.all([
    collection.find(query).sort({ displayOrder: 1, updatedAt: -1 }).skip(skip).limit(filters.pageSize).toArray(),
    collection.countDocuments(query),
  ]);
  return {
    content: documents.map(toDto),
    page: filters.page,
    pageSize: filters.pageSize,
    total,
    totalPages: total === 0 ? 0 : Math.ceil(total / filters.pageSize),
  };
}

export async function getAdminCmsContent(db: Db, slug: string, language: 'en' | 'bn'): Promise<CmsContentDto> {
  const document = await db.collection(COLLECTIONS.cmsContent).findOne({ slug, language });
  if (!document) throw new ApiError('NOT_FOUND', 'CMS content not found.');
  return toDto(document);
}

export async function getPublicCmsContent(
  db: Db,
  slug: string,
  language: 'en' | 'bn',
  now = new Date(),
): Promise<PublicCmsContentDto> {
  const document = await db.collection(COLLECTIONS.cmsContent).findOne({
    slug,
    language,
    status: 'Published',
    $and: [
      { $or: [{ startsAt: null }, { startsAt: { $exists: false } }, { startsAt: { $lte: now } }] },
      { $or: [{ endsAt: null }, { endsAt: { $exists: false } }, { endsAt: { $gt: now } }] },
    ],
  });
  if (!document) throw new ApiError('NOT_FOUND', 'Published content not found.');
  return publicDto(document);
}

export async function updateCmsContent(
  db: Db,
  slug: string,
  language: 'en' | 'bn',
  input: CmsUpdateInput,
  now = new Date(),
): Promise<CmsContentDto> {
  const collection = db.collection(COLLECTIONS.cmsContent);
  const current = await collection.findOne({ slug, language });
  if (!current) throw new ApiError('NOT_FOUND', 'CMS content not found.');

  const next = {
    title: input.title ?? String(current.title),
    body: input.body ?? String(current.body),
    status: input.status ?? (current.status as CmsContentDto['status']),
    mediaIds: input.mediaIds?.map((id) => new ObjectId(id)) ?? (current.mediaIds as ObjectId[]),
    altText: input.altText !== undefined ? input.altText : ((current.altText as string | null) ?? null),
    targetUrl: input.targetUrl !== undefined ? input.targetUrl : ((current.targetUrl as string | null) ?? null),
    displayOrder: input.displayOrder ?? Number(current.displayOrder ?? 0),
    startsAt: input.startsAt !== undefined ? (input.startsAt ? new Date(input.startsAt) : null) : (current.startsAt as Date | null),
    endsAt: input.endsAt !== undefined ? (input.endsAt ? new Date(input.endsAt) : null) : (current.endsAt as Date | null),
  };
  if (next.status === 'Published') {
    assertPublishable({ ...next, contentType: String(current.contentType) });
    await assertApprovedPublicMedia(db, next.mediaIds);
  }

  const historyEntry = {
    version: Number(current.version),
    title: current.title,
    body: current.body,
    status: current.status,
    mediaIds: current.mediaIds,
    altText: current.altText ?? null,
    targetUrl: current.targetUrl ?? null,
    displayOrder: current.displayOrder ?? 0,
    startsAt: current.startsAt ?? null,
    endsAt: current.endsAt ?? null,
    publishedAt: current.publishedAt ?? null,
    archivedAt: current.archivedAt ?? null,
    createdAt: current.updatedAt ?? current.createdAt ?? now,
  };
  const update: Document = {
    $set: {
      ...next,
      publishedAt: next.status === 'Published' ? now : null,
      archivedAt: next.status === 'Archived' ? now : null,
      updatedAt: now,
    },
    $inc: { version: 1 },
    $push: { history: historyEntry },
  };
  const updated = await collection.findOneAndUpdate(
    { _id: current._id, version: current.version },
    update,
    { returnDocument: 'after' },
  );
  if (!updated) throw new ApiError('CONFLICT', 'CMS content changed while you were editing. Reload and retry.');
  return toDto(updated);
}
