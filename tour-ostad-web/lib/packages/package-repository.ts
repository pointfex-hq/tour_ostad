import { Decimal128, Long, MongoServerError, ObjectId, type ClientSession, type Db, type Document } from 'mongodb';
import { COLLECTIONS } from '../db/collection-names';
import { ApiError } from '../server/api-envelope';
import { defaultPackageTag } from './package-label';
import { packagePublishBlockers } from './package-publish';
import type { PackageCreateInput, PackageUpdateInput } from './package-validation';

export type PackageDto = {
  id: string;
  slug: string;
  title: string;
  titleBn: string | null;
  tag: string;
  description: string;
  descriptionBn: string | null;
  destination: string;
  durationDays: number;
  difficulty: 'easy' | 'moderate' | 'challenging';
  confirmationMode: 'AutoPayment' | 'AdminApproval';
  status: 'Draft' | 'Published' | 'Archived';
  startingPrice: { amount: number; currency: 'BDT' };
  inclusions: string[];
  exclusions: string[];
  terms: string | null;
  cancellationPolicy: string | null;
  faq: Array<{ question: string; answer: string }>;
  coverMediaId: string | null;
  galleryMediaIds: string[];
  publishedAt: string | null;
  archivedAt: string | null;
  createdAt: string;
  updatedAt: string;
};

export type PackageListResult = {
  packages: PackageDto[];
  page: number;
  pageSize: number;
  total: number;
  totalPages: number;
};

function exactNumber(value: unknown): number {
  if (value instanceof Long) return value.toNumber();
  if (value instanceof Decimal128) return Number(value.toString());
  if (typeof value === 'number') return value;
  throw new ApiError('SERVICE_ERROR', 'Stored package money is invalid.');
}

function packageId(value: string): ObjectId {
  if (!ObjectId.isValid(value)) throw new ApiError('NOT_FOUND', 'Package not found.');
  return new ObjectId(value);
}

function mediaId(value: string | null | undefined): ObjectId | null {
  return value ? new ObjectId(value) : null;
}

function packageDocument(input: PackageCreateInput, now: Date): Document {
  return {
    slug: input.slug,
    title: input.title,
    titleBn: input.titleBn ?? null,
    tag: input.tag ?? defaultPackageTag(input.difficulty),
    description: input.description,
    descriptionBn: input.descriptionBn ?? null,
    destination: input.destination,
    durationDays: Long.fromNumber(input.durationDays),
    difficulty: input.difficulty,
    confirmationMode: input.confirmationMode ?? 'AdminApproval',
    status: 'Draft',
    startingPrice: { amount: Long.fromNumber(input.startingPrice), currency: 'BDT' },
    coverMediaId: mediaId(input.coverMediaId),
    galleryMediaIds: input.galleryMediaIds.map((value) => new ObjectId(value)),
    inclusions: input.inclusions,
    exclusions: input.exclusions,
    terms: input.terms ?? null,
    cancellationPolicy: input.cancellationPolicy ?? null,
    faq: input.faq,
    publishedAt: null,
    archivedAt: null,
    createdAt: now,
    updatedAt: now,
  };
}

function packageUpdate(input: PackageUpdateInput, now: Date): Document {
  const update: Document = { updatedAt: now };
  if (input.slug !== undefined) update.slug = input.slug;
  if (input.title !== undefined) update.title = input.title;
  if (input.titleBn !== undefined) update.titleBn = input.titleBn;
  if (input.tag !== undefined) update.tag = input.tag;
  if (input.description !== undefined) update.description = input.description;
  if (input.descriptionBn !== undefined) update.descriptionBn = input.descriptionBn;
  if (input.destination !== undefined) update.destination = input.destination;
  if (input.durationDays !== undefined) update.durationDays = Long.fromNumber(input.durationDays);
  if (input.difficulty !== undefined) update.difficulty = input.difficulty;
  if (input.confirmationMode !== undefined) update.confirmationMode = input.confirmationMode;
  if (input.startingPrice !== undefined) {
    update.startingPrice = { amount: Long.fromNumber(input.startingPrice), currency: 'BDT' };
  }
  if (input.coverMediaId !== undefined) update.coverMediaId = mediaId(input.coverMediaId);
  if (input.galleryMediaIds !== undefined) {
    update.galleryMediaIds = input.galleryMediaIds.map((value) => new ObjectId(value));
  }
  if (input.inclusions !== undefined) update.inclusions = input.inclusions;
  if (input.exclusions !== undefined) update.exclusions = input.exclusions;
  if (input.terms !== undefined) update.terms = input.terms;
  if (input.cancellationPolicy !== undefined) update.cancellationPolicy = input.cancellationPolicy;
  if (input.faq !== undefined) update.faq = input.faq;
  return update;
}

function toDto(document: Document): PackageDto {
  return {
    id: (document._id as ObjectId).toHexString(),
    slug: document.slug as string,
    title: document.title as string,
    titleBn: (document.titleBn as string | null) ?? null,
    tag: (document.tag as string | null) ?? defaultPackageTag(document.difficulty as PackageDto['difficulty']),
    description: document.description as string,
    descriptionBn: (document.descriptionBn as string | null) ?? null,
    destination: document.destination as string,
    durationDays: exactNumber(document.durationDays),
    difficulty: document.difficulty as PackageDto['difficulty'],
    confirmationMode: (document.confirmationMode as PackageDto['confirmationMode']) ?? 'AdminApproval',
    status: document.status as PackageDto['status'],
    startingPrice: {
      amount: exactNumber((document.startingPrice as Document).amount),
      currency: 'BDT',
    },
    inclusions: (document.inclusions as string[]) ?? [],
    exclusions: (document.exclusions as string[]) ?? [],
    terms: (document.terms as string | null) ?? null,
    cancellationPolicy: (document.cancellationPolicy as string | null) ?? null,
    faq: (document.faq as PackageDto['faq']) ?? [],
    coverMediaId: document.coverMediaId ? (document.coverMediaId as ObjectId).toHexString() : null,
    galleryMediaIds: ((document.galleryMediaIds as ObjectId[]) ?? []).map((value) => value.toHexString()),
    publishedAt: document.publishedAt ? (document.publishedAt as Date).toISOString() : null,
    archivedAt: document.archivedAt ? (document.archivedAt as Date).toISOString() : null,
    createdAt: (document.createdAt as Date).toISOString(),
    updatedAt: (document.updatedAt as Date).toISOString(),
  };
}

function escapeRegex(value: string): string {
  return value.replace(/[.*+?^${}()|[\]\\]/g, '\\$&');
}

function translateMongoError(error: unknown): never {
  if (error instanceof MongoServerError && error.code === 11000) {
    throw new ApiError('CONFLICT', 'A package with that slug already exists.', {
      slug: 'Choose a unique package slug.',
    });
  }
  throw error;
}

export async function listAdminPackages(
  db: Db,
  filters: { q?: string; status?: PackageDto['status']; page: number; pageSize: number },
): Promise<PackageListResult> {
  const query: Document = {};
  if (filters.status) query.status = filters.status;
  if (filters.q) {
    const search = new RegExp(escapeRegex(filters.q), 'i');
    query.$or = [{ title: search }, { destination: search }, { slug: search }];
  }
  const collection = db.collection(COLLECTIONS.packages);
  const total = await collection.countDocuments(query);
  const documents = await collection
    .find(query)
    .sort({ updatedAt: -1, _id: 1 })
    .skip((filters.page - 1) * filters.pageSize)
    .limit(filters.pageSize)
    .toArray();
  return {
    packages: documents.map(toDto),
    page: filters.page,
    pageSize: filters.pageSize,
    total,
    totalPages: Math.ceil(total / filters.pageSize),
  };
}

export async function getAdminPackage(db: Db, id: string): Promise<PackageDto> {
  const document = await db.collection(COLLECTIONS.packages).findOne({ _id: packageId(id) });
  if (!document) throw new ApiError('NOT_FOUND', 'Package not found.');
  return toDto(document);
}

export async function createPackage(db: Db, input: PackageCreateInput, now = new Date(), session?: ClientSession): Promise<PackageDto> {
  try {
    const document = packageDocument(input, now);
    const result = await db.collection(COLLECTIONS.packages).insertOne(document, { session });
    return toDto({ ...document, _id: result.insertedId });
  } catch (error) {
    return translateMongoError(error);
  }
}

export async function updatePackage(
  db: Db,
  id: string,
  input: PackageUpdateInput,
  now = new Date(),
): Promise<PackageDto> {
  try {
    const result = await db.collection(COLLECTIONS.packages).updateOne(
      { _id: packageId(id), status: { $ne: 'Archived' } },
      { $set: packageUpdate(input, now) },
    );
    if (!result.matchedCount) {
      const exists = await db.collection(COLLECTIONS.packages).countDocuments({ _id: packageId(id) });
      if (!exists) throw new ApiError('NOT_FOUND', 'Package not found.');
      throw new ApiError('CONFLICT', 'Archived packages cannot be edited.');
    }
    return getAdminPackage(db, id);
  } catch (error) {
    return translateMongoError(error);
  }
}

export async function publishPackage(db: Db, id: string, now = new Date()): Promise<PackageDto> {
  const _id = packageId(id);
  const document = await db.collection(COLLECTIONS.packages).findOne({ _id });
  if (!document) throw new ApiError('NOT_FOUND', 'Package not found.');
  if (document.status === 'Archived') throw new ApiError('CONFLICT', 'Archived packages cannot be published.');

  const departures = await db
    .collection(COLLECTIONS.departures)
    .find({ packageId: _id, status: { $in: ['Published', 'Scheduled'] } }, { projection: { _id: 1 } })
    .toArray();
  const departureIds = departures.map((departure) => departure._id);
  const [itineraryDays, priceTiers] = await Promise.all([
    db.collection(COLLECTIONS.itineraryDays).countDocuments({ packageId: _id }),
    departureIds.length
      ? db.collection(COLLECTIONS.priceTiers).countDocuments({ departureId: { $in: departureIds } })
      : Promise.resolve(0),
  ]);
  const blockers = packagePublishBlockers({
    title: document.title as string,
    description: document.description as string,
    startingPrice: exactNumber((document.startingPrice as Document).amount),
    itineraryDays,
    approvedDepartures: departures.length,
    priceTiers,
  });
  if (blockers.length) {
    throw new ApiError(
      'VALIDATION_ERROR',
      'Package cannot be published until required content is complete.',
      Object.fromEntries(blockers.map((field) => [field, 'Required before publishing.'])),
    );
  }

  await db.collection(COLLECTIONS.packages).updateOne(
    { _id },
    { $set: { status: 'Published', publishedAt: now, archivedAt: null, updatedAt: now } },
  );
  return getAdminPackage(db, id);
}

export async function archivePackage(db: Db, id: string, now = new Date()): Promise<PackageDto> {
  const result = await db.collection(COLLECTIONS.packages).updateOne(
    { _id: packageId(id) },
    { $set: { status: 'Archived', archivedAt: now, updatedAt: now } },
  );
  if (!result.matchedCount) throw new ApiError('NOT_FOUND', 'Package not found.');
  return getAdminPackage(db, id);
}

export async function restorePackage(db: Db, id: string, now = new Date()): Promise<PackageDto> {
  const _id = packageId(id);
  const collection = db.collection(COLLECTIONS.packages);
  const result = await collection.updateOne(
    { _id, status: 'Archived' },
    { $set: { status: 'Draft', archivedAt: null, publishedAt: null, updatedAt: now } },
  );
  if (!result.matchedCount) {
    const existing = await collection.findOne({ _id }, { projection: { _id: 1 } });
    if (!existing) throw new ApiError('NOT_FOUND', 'Package not found.');
    throw new ApiError('CONFLICT', 'Only archived packages can be restored.');
  }
  return getAdminPackage(db, id);
}
