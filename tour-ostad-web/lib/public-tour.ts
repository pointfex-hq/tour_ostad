import type {
  PublicCatalogPackage,
  PublicMedia,
  PublicPackageDetail,
  Tour,
  TourCardData,
} from './types';

const FALLBACK_COVER = '/assets/sajek-card.png';

export function mockTourToCard(tour: Tour): TourCardData {
  const departure = tour.departures[0];
  return {
    id: tour.id,
    slug: tour.slug,
    title: tour.title,
    destination: tour.destination,
    durationDays: tour.durationDays,
    difficulty: tour.difficulty,
    tag: tour.tag,
    description: tour.description,
    startingPrice: tour.startingPrice,
    coverImage: tour.coverImage,
    nextDeparture: departure?.date ?? null,
    availability: departure?.availability ?? 'not_open',
    seatsLeft: departure?.seatsLeft ?? 0,
  };
}

export function publicPackageToCard(pkg: PublicCatalogPackage): TourCardData {
  return {
    id: pkg.id,
    slug: pkg.slug,
    title: pkg.title,
    destination: pkg.destination,
    durationDays: pkg.durationDays,
    difficulty: pkg.difficulty,
    tag: pkg.tag,
    description: pkg.shortDescription,
    startingPrice: pkg.startingPrice,
    coverImage: {
      url: pkg.coverImage.url ?? FALLBACK_COVER,
      alt: pkg.coverImage.alt || pkg.title,
      ...(pkg.coverImage.attribution && { attribution: pkg.coverImage.attribution }),
    },
    nextDeparture: pkg.nextDeparture,
    availability: pkg.availability.status,
    seatsLeft: pkg.availability.seatsLeft,
  };
}

export function publicPackageToTour(pkg: PublicPackageDetail): Tour {
  return {
    id: pkg.id,
    slug: pkg.slug,
    title: pkg.title,
    destination: pkg.destination,
    durationDays: pkg.durationDays,
    difficulty: pkg.difficulty,
    tag: pkg.tag,
    description: pkg.description,
    startingPrice: pkg.startingPrice,
    coverImage: {
      url: pkg.coverImage?.url ?? FALLBACK_COVER,
      alt: pkg.coverImage?.alt || pkg.title,
      ...(pkg.coverImage?.attribution && { attribution: pkg.coverImage.attribution }),
    },
    gallery: pkg.gallery
      .filter((image): image is PublicMedia & { url: string } => image.url !== null)
      .map((image) => ({
        url: image.url,
        alt: image.alt || pkg.title,
        ...(image.attribution && { attribution: image.attribution }),
      })),
    departures: pkg.departures.map((departure) => ({
      id: departure.id,
      date: departure.startDate.slice(0, 10),
      endDate: departure.endDate.slice(0, 10),
      meetingPoint: departure.meetingPoint,
      capacity: departure.capacity,
      seatsLeft: departure.availability.seatsLeft,
      availability: departure.availability.status,
      prices: departure.prices ?? {
        adult: pkg.startingPrice.amount,
        child: pkg.startingPrice.amount,
        infant: 0,
      },
    })),
    itinerary: pkg.itinerary.map((day) => ({
      day: `DAY ${String(day.dayNumber).padStart(2, '0')}`,
      title: day.title,
      body: day.body,
      location: day.location ?? undefined,
      slots: day.slots,
    })),
    inclusions: pkg.inclusions,
    exclusions: pkg.exclusions,
  };
}
