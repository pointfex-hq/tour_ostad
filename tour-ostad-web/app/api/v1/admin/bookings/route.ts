import { Decimal128, Long, ObjectId, type Db, type Document } from 'mongodb';
import { adminBookingOptions, runAdminBookingRoute } from '@/lib/bookings/admin-booking-route';
import { COLLECTIONS as C } from '@/lib/db/collection-names';
import { ApiError } from '@/lib/server/api-envelope';

export const runtime = 'nodejs';
export const dynamic = 'force-dynamic';

function numberValue(value: unknown): number {
  const number = value instanceof Long
    ? value.toNumber()
    : value instanceof Decimal128
      ? Number(value.toString())
      : typeof value === 'number'
        ? value
        : NaN;
  if (!Number.isFinite(number)) throw new ApiError('SERVICE_ERROR', 'Stored booking amount is invalid.');
  return number;
}

function dateValue(value: unknown): string {
  if (!(value instanceof Date)) throw new ApiError('SERVICE_ERROR', 'Stored booking date is invalid.');
  return value.toISOString();
}

function counts(value: unknown) {
  const participantCounts = value as Document;
  return {
    adults: numberValue(participantCounts.adult),
    children: numberValue(participantCounts.child),
    infants: numberValue(participantCounts.infant),
  };
}

async function listBookings(db: Db) {
  const bookings = await db.collection(C.bookings).find({})
    .sort({ createdAt: -1 }).limit(100).toArray();
  const ids = bookings.map((booking) => booking._id as ObjectId);
  const packageIds = bookings.map((booking) => booking.packageId as ObjectId);
  const departureIds = bookings.map((booking) => booking.departureId as ObjectId);
  const [packages, departures, payments, participants] = await Promise.all([
    db.collection(C.packages).find({ _id: { $in: packageIds } }, { projection: { title: 1, destination: 1 } }).toArray(),
    db.collection(C.departures).find({ _id: { $in: departureIds } }, { projection: { startDate: 1, endDate: 1 } }).toArray(),
    db.collection(C.payments).find({ bookingId: { $in: ids } }).sort({ createdAt: -1 }).toArray(),
    db.collection(C.participants).find({ bookingId: { $in: ids } }, { projection: { bookingId: 1, roomLabel: 1 } }).sort({ createdAt: 1 }).toArray(),
  ]);
  const packagesById = new Map(packages.map((item) => [String(item._id), item]));
  const departuresById = new Map(departures.map((item) => [String(item._id), item]));
  const latestPayment = new Map<string, Document>();
  for (const payment of payments) {
    const key = String(payment.bookingId);
    if (!latestPayment.has(key)) latestPayment.set(key, payment);
  }
  const roomByBooking = new Map<string, string>();
  for (const participant of participants) {
    const key = String(participant.bookingId);
    if (!roomByBooking.has(key) && typeof participant.roomLabel === 'string') {
      roomByBooking.set(key, participant.roomLabel);
    }
  }

  return bookings.map((booking) => {
    const bookingId = String(booking._id);
    const payment = latestPayment.get(bookingId);
    const pkg = packagesById.get(String(booking.packageId));
    const departure = departuresById.get(String(booking.departureId));
    const contact = booking.contact as Document;
    const total = booking.total as Document;
    const status = String(booking.status);
    const bookingStatus = status === 'Pending' ? 'Review Queue' : status;
    const paymentStatus = payment ? String(payment.status) : 'No payment record';
    const history = Array.isArray(booking.statusHistory) ? booking.statusHistory as Document[] : [];
    const latestReason = history.at(-1)?.reason;
    const participantCounts = counts(booking.participantCounts);
    return {
      id: bookingId,
      reference: String(booking.reference),
      customerName: String(contact.name),
      email: String(contact.email),
      mobile: String(contact.mobile),
      tourTitle: typeof pkg?.title === 'string' ? pkg.title : 'Tour package unavailable',
      destination: typeof pkg?.destination === 'string' ? pkg.destination : '—',
      departureDate: departure?.startDate instanceof Date ? departure.startDate.toISOString() : '—',
      endDate: departure?.endDate instanceof Date ? departure.endDate.toISOString() : '—',
      ...participantCounts,
      totalBdt: numberValue(total.amount),
      status: bookingStatus,
      sslTransactionId: typeof payment?.tranId === 'string' ? payment.tranId : '—',
      sslChannel: payment ? `${payment.channel} · ${paymentStatus}` : paymentStatus,
      bookedAt: dateValue(booking.createdAt),
      roomAssignment: roomByBooking.get(bookingId) ?? 'Not assigned',
      notes: typeof latestReason === 'string' ? latestReason : '',
      paymentStatus,
    };
  });
}

export async function GET(request: Request) {
  return runAdminBookingRoute(request, async ({ db }) => listBookings(db));
}

export function OPTIONS(request: Request) {
  return adminBookingOptions(request);
}
