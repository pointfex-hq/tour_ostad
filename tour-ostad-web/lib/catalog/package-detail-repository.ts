import { Decimal128, Long, ObjectId, type Db, type Document } from 'mongodb';
import { COLLECTIONS } from '../db/collection-names';
import { deriveDepartureAvailability } from '../departures/departure-availability';
import { defaultPackageTag } from '../packages/package-label';
import { ApiError } from '../server/api-envelope';
import { legacyUnsplashAttribution } from '../media/legacy-unsplash';
import { optimizedMediaUrl } from './catalog-repository';

type Lang = 'en' | 'bn';
type Prices = { adult: number; child: number; infant: number };

function exact(value: unknown, field: string): number {
  if (value instanceof Long) return value.toNumber();
  if (value instanceof Decimal128) return Number(value.toString());
  if (typeof value === 'number') return value;
  throw new ApiError('SERVICE_ERROR', `Stored ${field} is invalid.`);
}

function id(value: string, resource: string): ObjectId {
  if (!/^[a-f\d]{24}$/i.test(value)) throw new ApiError('NOT_FOUND', `${resource} not found.`);
  return new ObjectId(value);
}

function priceMap(tiers: Document[]): Prices {
  const values = Object.fromEntries(
    tiers.map((tier) => [tier.participantType, exact((tier.amount as Document).amount, 'price tier')]),
  ) as Partial<Prices>;
  if (values.adult === undefined || values.child === undefined || values.infant === undefined) {
    throw new ApiError('SERVICE_ERROR', 'Departure price tiers are incomplete.');
  }
  return values as Prices;
}

async function holdsByDeparture(db: Db, departureIds: ObjectId[], now: Date): Promise<Map<string, number>> {
  if (!departureIds.length) return new Map();
  const groups = await db.collection(COLLECTIONS.seatHolds).aggregate([
    { $match: { departureId: { $in: departureIds }, status: 'Active', expiresAt: { $gt: now } } },
    { $group: { _id: '$departureId', seats: { $sum: '$seatCount' } } },
  ]).toArray();
  return new Map(groups.map((group) => [(group._id as ObjectId).toHexString(), exact(group.seats, 'held seats')]));
}

async function pricesByDeparture(db: Db, departureIds: ObjectId[]): Promise<Map<string, Prices>> {
  if (!departureIds.length) return new Map();
  const tiers = await db.collection(COLLECTIONS.priceTiers).find({ departureId: { $in: departureIds } }).toArray();
  const grouped = new Map<string, Document[]>();
  for (const tier of tiers) {
    const key = (tier.departureId as ObjectId).toHexString();
    grouped.set(key, [...(grouped.get(key) ?? []), tier]);
  }
  return new Map([...grouped].map(([key, documents]) => [key, priceMap(documents)]));
}

function localized(document: Document, english: string, bengali: string, lang: Lang): string {
  return lang === 'bn' && document[bengali] ? (document[bengali] as string) : (document[english] as string);
}

export async function getPublicPackageDetail(db: Db, slug: string, lang: Lang, now = new Date()) {
  if (!/^[a-z0-9]+(?:-[a-z0-9]+)*$/.test(slug)) throw new ApiError('NOT_FOUND', 'Package not found.');
  const packageDocument = await db.collection(COLLECTIONS.packages).findOne({ slug, status: 'Published' });
  if (!packageDocument) throw new ApiError('NOT_FOUND', 'Package not found.');
  const packageId = packageDocument._id as ObjectId;
  const [itinerary, departures, reviewDocuments, reviewStats] = await Promise.all([
    db.collection(COLLECTIONS.itineraryDays).find({ packageId }).sort({ dayNumber: 1 }).toArray(),
    db.collection(COLLECTIONS.departures)
      .find({ packageId, status: { $in: ['Published', 'Scheduled'] }, startDate: { $gte: now } })
      .sort({ startDate: 1 })
      .toArray(),
    db.collection(COLLECTIONS.reviews).find({ packageId, status: 'Approved' }).sort({ createdAt: -1 }).limit(20).toArray(),
    db.collection(COLLECTIONS.reviews).aggregate([
      { $match: { packageId, status: 'Approved' } },
      { $group: { _id: null, count: { $sum: 1 }, averageRating: { $avg: '$rating' } } },
    ]).toArray(),
  ]);
  const departureIds = departures.map((departure) => departure._id as ObjectId);
  const requestedMediaIds = [
    packageDocument.coverMediaId,
    ...((packageDocument.galleryMediaIds as ObjectId[]) ?? []),
    ...itinerary.flatMap((day) => (day.mediaIds as ObjectId[]) ?? []),
  ]
    .filter((value): value is ObjectId => value instanceof ObjectId);
  const [prices, holds, media] = await Promise.all([
    pricesByDeparture(db, departureIds),
    holdsByDeparture(db, departureIds, now),
    requestedMediaIds.length
      ? db.collection(COLLECTIONS.mediaAssets)
          .find({ _id: { $in: requestedMediaIds }, status: 'Approved', visibility: 'Public' })
          .toArray()
      : Promise.resolve([]),
  ]);
  const mediaById = new Map(media.map((asset) => [(asset._id as ObjectId).toHexString(), asset]));
  const mediaDto = (mediaId: ObjectId | null | undefined) => {
    const asset = mediaId ? mediaById.get(mediaId.toHexString()) : undefined;
    return asset
      ? {
          id: (asset._id as ObjectId).toHexString(),
          url: optimizedMediaUrl(asset),
          alt: (asset.alt as string | null) ?? localized(packageDocument, 'title', 'titleBn', lang),
          type: asset.resourceType as string,
          ...(asset.provider === 'Unsplash' && {
            attribution: legacyUnsplashAttribution({
              attribution: asset.attribution,
              photographerUrl: asset.photographerUrl,
              sourceUrl: asset.sourceUrl,
            }),
          }),
        }
      : null;
  };
  const departureDtos = departures.map((departure) => {
    const key = (departure._id as ObjectId).toHexString();
    const heldSeats = holds.get(key) ?? 0;
    const capacity = exact(departure.capacity, 'capacity');
    const confirmedSeats = exact(departure.confirmedSeats, 'confirmed seats');
    const derived = deriveDepartureAvailability({
      status: departure.status as string,
      capacity,
      confirmedSeats,
      heldSeats,
      bookingOpensAt: (departure.bookingOpensAt as Date | null) ?? null,
      bookingClosesAt: (departure.bookingClosesAt as Date | null) ?? null,
      now,
    });
    return {
      id: key,
      startDate: (departure.startDate as Date).toISOString(),
      endDate: (departure.endDate as Date).toISOString(),
      meetingPoint: departure.meetingPoint as string,
      capacity,
      prices: prices.get(key) ?? null,
      availability: { status: derived.availability, seatsLeft: derived.availableSeats },
      bookingOpensAt: departure.bookingOpensAt ? (departure.bookingOpensAt as Date).toISOString() : null,
      bookingClosesAt: departure.bookingClosesAt ? (departure.bookingClosesAt as Date).toISOString() : null,
    };
  });
  const ratingStats = reviewStats[0] as Document | undefined;
  return {
    id: packageId.toHexString(),
    slug: packageDocument.slug as string,
    title: localized(packageDocument, 'title', 'titleBn', lang),
    description: localized(packageDocument, 'description', 'descriptionBn', lang),
    destination: packageDocument.destination as string,
    durationDays: exact(packageDocument.durationDays, 'duration'),
    difficulty: packageDocument.difficulty as string,
    tag:
      (packageDocument.tag as string | null) ??
      defaultPackageTag(packageDocument.difficulty as 'easy' | 'moderate' | 'challenging'),
    startingPrice: { amount: exact((packageDocument.startingPrice as Document).amount, 'starting price'), currency: 'BDT' },
    coverImage: mediaDto(packageDocument.coverMediaId as ObjectId | null),
    gallery: ((packageDocument.galleryMediaIds as ObjectId[]) ?? []).map(mediaDto).filter(Boolean),
    itinerary: itinerary.map((day) => ({
      id: (day._id as ObjectId).toHexString(),
      dayNumber: exact(day.dayNumber, 'itinerary day'),
      title: localized(day, 'title', 'titleBn', lang),
      body: localized(day, 'body', 'bodyBn', lang),
      location: (day.location as string | null) ?? null,
      media: ((day.mediaIds as ObjectId[]) ?? []).map(mediaDto).filter(Boolean),
      slots: ((day.slots as Document[]) ?? []).map((slot) => ({
        time: slot.time as string,
        window: slot.window as string,
        activity: slot.activity as string,
      })),
    })),
    inclusions: (packageDocument.inclusions as string[]) ?? [],
    exclusions: (packageDocument.exclusions as string[]) ?? [],
    faq: (packageDocument.faq as Array<{ question: string; answer: string }>) ?? [],
    terms: (packageDocument.terms as string | null) ?? null,
    cancellationPolicy: (packageDocument.cancellationPolicy as string | null) ?? null,
    departures: departureDtos,
    reviews: {
      averageRating: ratingStats ? exact(ratingStats.averageRating, 'average rating') : null,
      count: ratingStats ? exact(ratingStats.count, 'review count') : 0,
      items: reviewDocuments.map((review) => ({
        id: (review._id as ObjectId).toHexString(),
        rating: exact(review.rating, 'review rating'),
        title: (review.title as string | null) ?? null,
        body: review.body as string,
        createdAt: (review.createdAt as Date).toISOString(),
      })),
    },
  };
}

export async function getPublicDepartureAvailability(db: Db, departureId: string, now = new Date()) {
  const _id = id(departureId, 'Departure');
  const normalizedId = _id.toHexString();
  const departure = await db.collection(COLLECTIONS.departures).findOne({
    _id,
    status: { $in: ['Published', 'Scheduled'] },
  });
  if (!departure) throw new ApiError('NOT_FOUND', 'Departure not found.');
  const [prices, holds] = await Promise.all([
    pricesByDeparture(db, [_id]),
    holdsByDeparture(db, [_id], now),
  ]);
  const capacity = exact(departure.capacity, 'capacity');
  const confirmedSeats = exact(departure.confirmedSeats, 'confirmed seats');
  const heldSeats = holds.get(normalizedId) ?? 0;
  const derived = deriveDepartureAvailability({
    status: departure.status as string,
    capacity,
    confirmedSeats,
    heldSeats,
    bookingOpensAt: (departure.bookingOpensAt as Date | null) ?? null,
    bookingClosesAt: (departure.bookingClosesAt as Date | null) ?? null,
    now,
  });
  return {
    departureId: normalizedId,
    capacity,
    confirmedSeats,
    heldSeats,
    availableSeats: derived.availableSeats,
    status: derived.availability,
    priceTiers: prices.get(normalizedId) ?? null,
    holdMinutes: 15,
  };
}
