import { Decimal128, Long, ObjectId, type Db, type Document } from 'mongodb';
import { COLLECTIONS as C } from '../db/collection-names';
import { optimizedMediaUrl } from '../catalog/catalog-repository';
import { ApiError } from '../server/api-envelope';

function storedNumber(value: unknown, field: string): number {
  const number =
    value instanceof Long
      ? value.toNumber()
      : value instanceof Decimal128
        ? Number(value.toString())
        : typeof value === 'number'
          ? value
          : NaN;
  if (!Number.isFinite(number)) {
    throw new ApiError('SERVICE_ERROR', `Stored account ${field} is invalid.`);
  }
  return number;
}

function storedDate(value: unknown, field: string): string {
  if (!(value instanceof Date) || !Number.isFinite(value.getTime())) {
    throw new ApiError('SERVICE_ERROR', `Stored account ${field} is invalid.`);
  }
  return value.toISOString();
}

function participantCounts(value: unknown) {
  const counts = value as Document;
  return {
    adults: storedNumber(counts.adult, 'adult count'),
    children: storedNumber(counts.child, 'child count'),
    infants: storedNumber(counts.infant, 'infant count'),
  };
}

export async function listAccountBookings(db: Db, userId: ObjectId) {
  const bookings = await db
    .collection(C.bookings)
    .find(
      { userId },
      {
        projection: {
          reference: 1,
          packageId: 1,
          departureId: 1,
          status: 1,
          participantCounts: 1,
          total: 1,
          createdAt: 1,
        },
      },
    )
    .sort({ createdAt: -1 })
    .limit(100)
    .toArray();
  if (!bookings.length) return [];

  const bookingIds = bookings.map((booking) => booking._id as ObjectId);
  const packageIds = [...new Set(bookings.map((booking) => String(booking.packageId)))].map(
    (id) => new ObjectId(id),
  );
  const departureIds = [...new Set(bookings.map((booking) => String(booking.departureId)))].map(
    (id) => new ObjectId(id),
  );
  const [packages, departures, payments, participants] = await Promise.all([
    db
      .collection(C.packages)
      .find(
        { _id: { $in: packageIds } },
        { projection: { slug: 1, title: 1, destination: 1, durationDays: 1, coverMediaId: 1 } },
      )
      .toArray(),
    db
      .collection(C.departures)
      .find(
        { _id: { $in: departureIds } },
        { projection: { startDate: 1, endDate: 1, meetingPoint: 1 } },
      )
      .toArray(),
    db
      .collection(C.payments)
      .find({ bookingId: { $in: bookingIds } }, { projection: { bookingId: 1, tranId: 1, channel: 1, status: 1 } })
      .sort({ createdAt: -1, _id: -1 })
      .toArray(),
    db
      .collection(C.participants)
      .find({ bookingId: { $in: bookingIds } }, { projection: { bookingId: 1, roomLabel: 1 } })
      .sort({ createdAt: 1 })
      .toArray(),
  ]);
  const mediaIds = packages
    .map((item) => item.coverMediaId as ObjectId | null)
    .filter((id): id is ObjectId => id instanceof ObjectId);
  const media = mediaIds.length
    ? await db
        .collection(C.mediaAssets)
        .find(
          { _id: { $in: mediaIds }, status: 'Approved', visibility: 'Public', resourceType: 'image' },
          { projection: { provider: 1, publicId: 1, imageUrl: 1, resourceType: 1 } },
        )
        .toArray()
    : [];
  const packagesById = new Map(packages.map((item) => [String(item._id), item]));
  const departuresById = new Map(departures.map((item) => [String(item._id), item]));
  const mediaById = new Map(media.map((item) => [String(item._id), item]));
  const latestPaymentByBooking = new Map<string, Document>();
  for (const payment of payments) {
    const key = String(payment.bookingId);
    if (!latestPaymentByBooking.has(key)) latestPaymentByBooking.set(key, payment);
  }
  const roomByBooking = new Map<string, string>();
  for (const participant of participants) {
    if (typeof participant.roomLabel === 'string') {
      const key = String(participant.bookingId);
      if (!roomByBooking.has(key)) roomByBooking.set(key, participant.roomLabel);
    }
  }

  return bookings.map((booking) => {
    const id = String(booking._id);
    const packageInfo = packagesById.get(String(booking.packageId));
    const departure = departuresById.get(String(booking.departureId));
    const latestPayment = latestPaymentByBooking.get(id);
    const coverId = packageInfo?.coverMediaId as ObjectId | null | undefined;
    const counts = participantCounts(booking.participantCounts);
    return {
      id,
      reference: String(booking.reference),
      tourSlug: typeof packageInfo?.slug === 'string' ? packageInfo.slug : '',
      tourTitle: typeof packageInfo?.title === 'string' ? packageInfo.title : 'Tour package unavailable',
      destination: typeof packageInfo?.destination === 'string' ? packageInfo.destination : '',
      coverImage: coverId ? optimizedMediaUrl(mediaById.get(coverId.toHexString())) : null,
      departureDate: departure?.startDate instanceof Date ? departure.startDate.toISOString() : null,
      endDate: departure?.endDate instanceof Date ? departure.endDate.toISOString() : null,
      durationDays: packageInfo ? storedNumber(packageInfo.durationDays, 'trip duration') : null,
      meetingPoint: typeof departure?.meetingPoint === 'string' ? departure.meetingPoint : '',
      ...counts,
      totalBdt: storedNumber((booking.total as Document).amount, 'booking total'),
      status: String(booking.status),
      paymentStatus: typeof latestPayment?.status === 'string' ? latestPayment.status : null,
      transactionId: typeof latestPayment?.tranId === 'string' ? latestPayment.tranId : null,
      paymentChannel: typeof latestPayment?.channel === 'string' ? latestPayment.channel : null,
      roomAssignment: roomByBooking.get(id) ?? null,
      bookedAt: storedDate(booking.createdAt, 'booking date'),
    };
  });
}

export async function listAccountPayments(db: Db, userId: ObjectId) {
  const bookings = await db
    .collection(C.bookings)
    .find({ userId }, { projection: { _id: 1, reference: 1, packageId: 1 } })
    .sort({ createdAt: -1 })
    .limit(100)
    .toArray();
  if (!bookings.length) return [];

  const bookingsById = new Map(bookings.map((booking) => [String(booking._id), booking]));
  const packageIds = [...new Set(bookings.map((booking) => String(booking.packageId)))].map(
    (id) => new ObjectId(id),
  );
  const [payments, packages] = await Promise.all([
    db
      .collection(C.payments)
      .find(
        { bookingId: { $in: [...bookingsById.values()].map((booking) => booking._id) } },
        { projection: { bookingId: 1, tranId: 1, channel: 1, method: 1, status: 1, amount: 1, createdAt: 1 } },
      )
      .sort({ createdAt: -1, _id: -1 })
      .limit(200)
      .toArray(),
    db
      .collection(C.packages)
      .find({ _id: { $in: packageIds } }, { projection: { title: 1 } })
      .toArray(),
  ]);
  const packagesById = new Map(packages.map((item) => [String(item._id), item]));

  return payments.flatMap((payment) => {
    const booking = bookingsById.get(String(payment.bookingId));
    if (!booking) return [];
    const packageInfo = packagesById.get(String(booking.packageId));
    return [{
      id: String(payment._id),
      transactionId: String(payment.tranId),
      bookingRef: String(booking.reference),
      tourTitle: typeof packageInfo?.title === 'string' ? packageInfo.title : 'Tour package unavailable',
      date: storedDate(payment.createdAt, 'payment date'),
      amountBdt: storedNumber((payment.amount as Document).amount, 'payment amount'),
      channel: String(payment.channel),
      method: String(payment.method),
      status: String(payment.status),
    }];
  });
}
