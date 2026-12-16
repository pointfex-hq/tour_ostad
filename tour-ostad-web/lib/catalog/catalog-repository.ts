import { Decimal128, Long, ObjectId, type Db, type Document } from 'mongodb';
import { COLLECTIONS } from '../db/collection-names';
import { deriveDepartureAvailability } from '../departures/departure-availability';
import {
  legacyUnsplashAttribution,
  resizeLegacyUnsplashImageUrl,
} from '../media/legacy-unsplash';
import { defaultPackageTag } from '../packages/package-label';
import { ApiError } from '../server/api-envelope';
import type { CatalogFilters } from './catalog-validation';
import type { MediaAttribution } from '../types';

export type PublicPackageCard = {
  id: string;
  slug: string;
  title: string;
  shortDescription: string;
  destination: string;
  durationDays: number;
  difficulty: 'easy' | 'moderate' | 'challenging';
  startingPrice: { amount: number; currency: 'BDT' };
  nextDeparture: string | null;
  availability: { status: 'available' | 'limited' | 'sold_out' | 'not_open'; seatsLeft: number };
  coverImage: { url: string | null; alt: string; attribution?: MediaAttribution };
  tag: string;
};

export type PublicCatalogResult = {
  packages: PublicPackageCard[];
  page: number;
  pageSize: number;
  total: number;
  totalPages: number;
};

function exactNumber(value: unknown, field: string): number {
  if (value instanceof Long) return value.toNumber();
  if (value instanceof Decimal128) return Number(value.toString());
  if (typeof value === 'number') return value;
  throw new ApiError('SERVICE_ERROR', `Stored catalog ${field} is invalid.`);
}

function escapeRegex(value: string): string {
  return value.replace(/[.*+?^${}()|[\]\\]/g, '\\$&');
}

function startOfDay(value: string): Date {
  return new Date(`${value}T00:00:00.000Z`);
}

function endOfDay(value: string): Date {
  return new Date(`${value}T23:59:59.999Z`);
}

export function buildCatalogPipeline(filters: CatalogFilters, now: Date): Document[] {
  const match: Document = { status: 'Published' };
  if (filters.q) {
    const search = new RegExp(escapeRegex(filters.q), 'i');
    match.$or = [
      { title: search },
      { titleBn: search },
      { destination: search },
      { description: search },
      { descriptionBn: search },
    ];
  }
  if (filters.destination) match.destination = new RegExp(`^${escapeRegex(filters.destination)}$`, 'i');
  if (filters.difficulty) match.difficulty = filters.difficulty;
  if (filters.minPrice !== undefined || filters.maxPrice !== undefined) {
    match['startingPrice.amount'] = {
      ...(filters.minPrice !== undefined ? { $gte: filters.minPrice } : {}),
      ...(filters.maxPrice !== undefined ? { $lte: filters.maxPrice } : {}),
    };
  }
  if (filters.durationMin !== undefined || filters.durationMax !== undefined) {
    match.durationDays = {
      ...(filters.durationMin !== undefined ? { $gte: filters.durationMin } : {}),
      ...(filters.durationMax !== undefined ? { $lte: filters.durationMax } : {}),
    };
  }
  const departureConditions: Document[] = [
    { $eq: ['$packageId', '$$packageId'] },
    { $in: ['$status', ['Published', 'Scheduled']] },
    { $gte: ['$startDate', filters.departureFrom ? startOfDay(filters.departureFrom) : now] },
  ];
  if (filters.departureTo) departureConditions.push({ $lte: ['$startDate', endOfDay(filters.departureTo)] });
  const sort: Document =
    filters.sort === 'price_asc'
      ? { 'startingPrice.amount': 1, _id: 1 }
      : filters.sort === 'price_desc'
        ? { 'startingPrice.amount': -1, _id: 1 }
        : filters.sort === 'duration_asc'
          ? { durationDays: 1, _id: 1 }
        : filters.sort === 'departure_asc'
          ? { 'nextDeparture.startDate': 1, _id: 1 }
          : { publishedAt: -1, _id: 1 };
  const pipeline: Document[] = [
    { $match: match },
    {
      $lookup: {
        from: COLLECTIONS.departures,
        let: { packageId: '$_id' },
        pipeline: [
          { $match: { $expr: { $and: departureConditions } } },
          { $sort: { startDate: 1, _id: 1 } },
          { $limit: 1 },
        ],
        as: 'bookableDepartures',
      },
    },
    { $set: { nextDeparture: { $arrayElemAt: ['$bookableDepartures', 0] } } },
  ];
  if (filters.departureFrom || filters.departureTo) pipeline.push({ $match: { nextDeparture: { $ne: null } } });
  pipeline.push(
    { $sort: sort },
    {
      $facet: {
        items: [{ $skip: (filters.page - 1) * filters.pageSize }, { $limit: filters.pageSize }],
        count: [{ $count: 'total' }],
      },
    },
  );
  return pipeline;
}

export function optimizedMediaUrl(document: Document | undefined): string | null {
  if (!document) return null;
  const publicId = document.publicId as string;
  if (document.provider === 'Cloudinary') {
    const cloudName = process.env.CLOUDINARY_CLOUD_NAME?.trim();
    if (!cloudName) return null;
    const encoded = publicId.split('/').map(encodeURIComponent).join('/');
    const resourceType = document.resourceType === 'video' ? 'video' : document.resourceType === 'document' ? 'raw' : 'image';
    const transformation = resourceType === 'image' ? 'f_auto,q_auto,w_900/' : resourceType === 'video' ? 'q_auto/' : '';
    return `https://res.cloudinary.com/${encodeURIComponent(cloudName)}/${resourceType}/upload/${transformation}${encoded}`;
  }
  if (document.provider === 'Unsplash') {
    return resizeLegacyUnsplashImageUrl(
      typeof document.imageUrl === 'string' ? document.imageUrl : publicId,
      900,
    );
  }
  return null;
}

function shortDescription(value: string): string {
  return value.length <= 180 ? value : `${value.slice(0, 177).trimEnd()}...`;
}

export async function listPublicPackages(
  db: Db,
  filters: CatalogFilters,
  now = new Date(),
): Promise<PublicCatalogResult> {
  const [facet = { items: [], count: [] }] = await db
    .collection(COLLECTIONS.packages)
    .aggregate(buildCatalogPipeline(filters, now))
    .toArray();
  const documents = (facet.items as Document[]) ?? [];
  const total = ((facet.count as Document[])?.[0]?.total as number | undefined) ?? 0;
  const departures = documents
    .map((document) => document.nextDeparture as Document | undefined)
    .filter((document): document is Document => Boolean(document));
  const departureIds = departures.map((document) => document._id as ObjectId);
  const mediaIds = documents
    .map((document) => document.coverMediaId as ObjectId | null)
    .filter((id): id is ObjectId => Boolean(id));
  const [holdGroups, media] = await Promise.all([
    departureIds.length
      ? db.collection(COLLECTIONS.seatHolds)
          .aggregate([
            { $match: { departureId: { $in: departureIds }, status: 'Active', expiresAt: { $gt: now } } },
            { $group: { _id: '$departureId', seats: { $sum: '$seatCount' } } },
          ])
          .toArray()
      : Promise.resolve([]),
    mediaIds.length
      ? db.collection(COLLECTIONS.mediaAssets)
          .find({ _id: { $in: mediaIds }, status: 'Approved', visibility: 'Public', resourceType: 'image' })
          .toArray()
      : Promise.resolve([]),
  ]);
  const heldByDeparture = new Map(
    holdGroups.map((group) => [(group._id as ObjectId).toHexString(), exactNumber(group.seats, 'held seats')]),
  );
  const mediaById = new Map(media.map((asset) => [(asset._id as ObjectId).toHexString(), asset]));
  const packages = documents.map((document): PublicPackageCard => {
    const departure = document.nextDeparture as Document | undefined;
    const heldSeats = departure
      ? heldByDeparture.get((departure._id as ObjectId).toHexString()) ?? 0
      : 0;
    const capacity = departure ? exactNumber(departure.capacity, 'capacity') : 0;
    const confirmedSeats = departure ? exactNumber(departure.confirmedSeats, 'confirmed seats') : 0;
    const derived = departure
      ? deriveDepartureAvailability({
          status: departure.status as string,
          capacity,
          confirmedSeats,
          heldSeats,
          bookingOpensAt: (departure.bookingOpensAt as Date | null) ?? null,
          bookingClosesAt: (departure.bookingClosesAt as Date | null) ?? null,
          now,
        })
      : { availableSeats: 0, availability: 'not_open' as const };
    const localizedTitle =
      filters.lang === 'bn' && document.titleBn ? (document.titleBn as string) : (document.title as string);
    const localizedDescription =
      filters.lang === 'bn' && document.descriptionBn
        ? (document.descriptionBn as string)
        : (document.description as string);
    const coverId = document.coverMediaId as ObjectId | null;
    const cover = coverId ? mediaById.get(coverId.toHexString()) : undefined;
    const difficulty = document.difficulty as PublicPackageCard['difficulty'];
    return {
      id: (document._id as ObjectId).toHexString(),
      slug: document.slug as string,
      title: localizedTitle,
      shortDescription: shortDescription(localizedDescription),
      destination: document.destination as string,
      durationDays: exactNumber(document.durationDays, 'duration'),
      difficulty,
      startingPrice: {
        amount: exactNumber((document.startingPrice as Document).amount, 'starting price'),
        currency: 'BDT',
      },
      nextDeparture: departure ? (departure.startDate as Date).toISOString() : null,
      availability: { status: derived.availability, seatsLeft: derived.availableSeats },
      coverImage: {
        url: optimizedMediaUrl(cover),
        alt: ((cover?.alt as string | null) ?? localizedTitle),
        ...(cover?.provider === 'Unsplash' && {
          attribution: legacyUnsplashAttribution({
            attribution: cover.attribution,
            photographerUrl: cover.photographerUrl,
            sourceUrl: cover.sourceUrl,
          }),
        }),
      },
      tag: (document.tag as string | null) ?? defaultPackageTag(difficulty),
    };
  });
  return {
    packages,
    page: filters.page,
    pageSize: filters.pageSize,
    total,
    totalPages: Math.ceil(total / filters.pageSize),
  };
}
