import { Decimal128, Long, ObjectId, type Db, type Document } from 'mongodb';
import { COLLECTIONS as C } from '../db/collection-names';
import { ApiError } from '../server/api-envelope';

export type AdminHistoryRecord = {
  id: string;
  tourTitle: string;
  destination: string;
  departureDate: string;
  endDate: string;
  durationDays: number;
  travellersServed: number;
  capacity: number;
  revenueBdt: number;
  leadGuide: string;
  rating: number;
  status: 'Completed' | 'Cancelled';
  incidentsCount: number;
  coverImage: string;
  highlights: string[];
  postTripSummary: string;
  settlementRef: string;
};

function storedNumber(value: unknown, field: string): number {
  const parsed = value instanceof Long
    ? value.toNumber()
    : value instanceof Decimal128
      ? Number(value.toString())
      : typeof value === 'number'
        ? value
        : NaN;
  if (!Number.isSafeInteger(parsed) || parsed < 0) {
    throw new ApiError('SERVICE_ERROR', `Stored history ${field} is invalid.`);
  }
  return parsed;
}

function id(value: unknown, field: string): ObjectId {
  if (!(value instanceof ObjectId)) {
    throw new ApiError('SERVICE_ERROR', `Stored history ${field} is invalid.`);
  }
  return value;
}

function date(value: unknown, field: string): Date {
  if (!(value instanceof Date) || Number.isNaN(value.getTime())) {
    throw new ApiError('SERVICE_ERROR', `Stored history ${field} is invalid.`);
  }
  return value;
}

export async function listAdminHistory(db: Db): Promise<AdminHistoryRecord[]> {
  const departures = await db.collection(C.departures)
    .find({ status: { $in: ['Completed', 'Cancelled'] } })
    .sort({ endDate: -1, _id: -1 })
    .limit(200)
    .toArray();
  if (departures.length === 0) return [];

  const departureIds = departures.map((row) => id(row._id, 'departure id'));
  const packageIds = [...new Map(
    departures.map((row) => {
      const packageId = id(row.packageId, 'package id');
      return [packageId.toHexString(), packageId] as const;
    }),
  ).values()];
  const [packages, bookings, incidents, assignments, itinerary] = await Promise.all([
    db.collection(C.packages).find({ _id: { $in: packageIds } }).toArray(),
    db.collection(C.bookings).find({
      departureId: { $in: departureIds },
      status: { $in: ['Confirmed', 'Completed'] },
    }).toArray(),
    db.collection(C.incidents).find({ departureId: { $in: departureIds } }).toArray(),
    db.collection(C.staffAssignments).find({
      departureId: { $in: departureIds },
      assignmentRole: 'LeadGuide',
      status: { $in: ['Assigned', 'CheckedIn', 'Completed'] },
    }).toArray(),
    db.collection(C.itineraryDays).find({ packageId: { $in: packageIds } })
      .sort({ dayNumber: 1 })
      .toArray(),
  ]);
  const bookingIds = bookings.map((row) => id(row._id, 'booking id'));
  const staffIds = assignments.map((row) => id(row.staffId, 'staff id'));
  const coverMediaIds = packages.flatMap((row) =>
    row.coverMediaId instanceof ObjectId ? [row.coverMediaId] : [],
  );
  const [payments, reviews, staff, users, media] = await Promise.all([
    db.collection(C.payments).find({
      bookingId: { $in: bookingIds },
      status: 'Verified',
    }).sort({ createdAt: -1 }).toArray(),
    db.collection(C.reviews).find({
      bookingId: { $in: bookingIds },
      status: 'Approved',
    }).toArray(),
    db.collection(C.staff).find({ _id: { $in: staffIds } }).toArray(),
    db.collection(C.users).find({ _id: { $in: staffIds } }, { projection: { name: 1 } }).toArray(),
    db.collection(C.mediaAssets).find({
      _id: { $in: coverMediaIds },
      status: 'Approved',
      visibility: 'Public',
    }).toArray(),
  ]);

  const packagesById = new Map(packages.map((row) => [id(row._id, 'package id').toHexString(), row]));
  const bookingsByDeparture = new Map<string, Document[]>();
  for (const booking of bookings) {
    const key = id(booking.departureId, 'booking departure id').toHexString();
    bookingsByDeparture.set(key, [...(bookingsByDeparture.get(key) ?? []), booking]);
  }
  const paymentsByBooking = new Map<string, Document[]>();
  for (const payment of payments) {
    const key = id(payment.bookingId, 'payment booking id').toHexString();
    paymentsByBooking.set(key, [...(paymentsByBooking.get(key) ?? []), payment]);
  }
  const reviewsByBooking = new Map<string, Document[]>();
  for (const review of reviews) {
    const key = id(review.bookingId, 'review booking id').toHexString();
    reviewsByBooking.set(key, [...(reviewsByBooking.get(key) ?? []), review]);
  }
  const incidentsByDeparture = new Map<string, number>();
  for (const incident of incidents) {
    const key = id(incident.departureId, 'incident departure id').toHexString();
    incidentsByDeparture.set(key, (incidentsByDeparture.get(key) ?? 0) + 1);
  }
  const guideNameByStaffId = new Map(
    users.map((user) => [id(user._id, 'user id').toHexString(), String(user.name)]),
  );
  const staffUserByStaffId = new Map(
    staff.map((row) => [id(row._id, 'staff id').toHexString(), id(row.userId, 'staff user id').toHexString()]),
  );
  const guideByDeparture = new Map(
    assignments.map((row) => {
      const staffId = id(row.staffId, 'staff id').toHexString();
      const userId = staffUserByStaffId.get(staffId);
      return [id(row.departureId, 'assignment departure id').toHexString(), userId ? guideNameByStaffId.get(userId) ?? 'Unassigned' : 'Unassigned'];
    }),
  );
  const mediaById = new Map(media.map((row) => [id(row._id, 'media id').toHexString(), row]));
  const itineraryByPackage = new Map<string, string[]>();
  for (const day of itinerary) {
    const key = id(day.packageId, 'itinerary package id').toHexString();
    itineraryByPackage.set(key, [...(itineraryByPackage.get(key) ?? []), String(day.title)]);
  }

  return departures.map((departure) => {
    const departureId = id(departure._id, 'departure id').toHexString();
    const packageId = id(departure.packageId, 'package id').toHexString();
    const pkg = packagesById.get(packageId);
    if (!pkg) throw new ApiError('SERVICE_ERROR', 'A historical departure is missing its package.');
    const departureBookings = bookingsByDeparture.get(departureId) ?? [];
    const served = departureBookings.reduce((sum, booking) => {
      const counts = booking.participantCounts as Document;
      return sum + storedNumber(counts.adult, 'adult traveller count')
        + storedNumber(counts.child, 'child traveller count')
        + storedNumber(counts.infant, 'infant traveller count');
    }, 0);
    const departurePayments = departureBookings.flatMap((booking) =>
      paymentsByBooking.get(id(booking._id, 'booking id').toHexString()) ?? [],
    );
    const departureReviews = departureBookings.flatMap((booking) =>
      reviewsByBooking.get(id(booking._id, 'booking id').toHexString()) ?? [],
    );
    const ratings = departureReviews
      .map((review) => storedNumber(review.rating, 'rating'))
      .filter((rating) => rating >= 1 && rating <= 5);
    const coverMediaId = pkg.coverMediaId instanceof ObjectId ? pkg.coverMediaId.toHexString() : '';
    const cover = mediaById.get(coverMediaId);
    const startDate = date(departure.startDate, 'start date');
    const endDate = date(departure.endDate, 'end date');
    const durationDays = pkg.durationDays === undefined
      ? Math.max(1, Math.ceil((endDate.getTime() - startDate.getTime()) / 86_400_000) + 1)
      : storedNumber(pkg.durationDays, 'trip length');
    const latestPayment = departurePayments[0];
    return {
      id: departureId,
      tourTitle: String(pkg.title),
      destination: String(pkg.destination),
      departureDate: startDate.toISOString(),
      endDate: endDate.toISOString(),
      durationDays,
      travellersServed: served,
      capacity: storedNumber(departure.capacity, 'capacity'),
      revenueBdt: departurePayments.reduce((sum, payment) => {
        const amount = payment.amount as Document;
        return sum + storedNumber(amount.amount, 'payment amount');
      }, 0),
      leadGuide: guideByDeparture.get(departureId) ?? 'Unassigned',
      rating: ratings.length
        ? Number((ratings.reduce((sum, rating) => sum + rating, 0) / ratings.length).toFixed(1))
        : 0,
      status: departure.status as 'Completed' | 'Cancelled',
      incidentsCount: incidentsByDeparture.get(departureId) ?? 0,
      coverImage: typeof cover?.imageUrl === 'string' ? cover.imageUrl : '/assets/hero-bangladesh.png',
      highlights: itineraryByPackage.get(packageId) ?? [],
      postTripSummary: typeof departure.postTripSummary === 'string'
        ? departure.postTripSummary
        : 'No post-trip debrief has been recorded.',
      settlementRef: typeof latestPayment?.tranId === 'string' ? latestPayment.tranId : 'No verified payment.',
    };
  });
}
