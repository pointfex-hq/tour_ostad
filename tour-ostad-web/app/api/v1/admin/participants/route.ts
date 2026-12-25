import { ObjectId, type Db, type Document } from 'mongodb';
import { z } from 'zod';
import { adminBookingOptions, runAdminBookingRoute } from '@/lib/bookings/admin-booking-route';
import { COLLECTIONS as C } from '@/lib/db/collection-names';
import { recordAudit } from '@/lib/server/audit';
import { ApiError } from '@/lib/server/api-envelope';
import { parseJsonBody } from '@/lib/server/validate';

export const runtime = 'nodejs';
export const dynamic = 'force-dynamic';

function iso(value: unknown) {
  return value instanceof Date ? value.toISOString() : null;
}

async function listParticipants(db: Db) {
  const participants = await db.collection(C.participants).find({})
    .sort({ createdAt: -1 }).limit(500).toArray();
  const bookingIds = [...new Map(participants.map((participant) => [
    String(participant.bookingId),
    participant.bookingId as ObjectId,
  ])).values()];
  const bookings = await db.collection(C.bookings).find({ _id: { $in: bookingIds } }).toArray();
  const packageIds = bookings.map((booking) => booking.packageId as ObjectId);
  const departureIds = bookings.map((booking) => booking.departureId as ObjectId);
  const [packages, departures, payments] = await Promise.all([
    db.collection(C.packages).find({ _id: { $in: packageIds } }, { projection: { title: 1, destination: 1 } }).toArray(),
    db.collection(C.departures).find({ _id: { $in: departureIds } }, { projection: { startDate: 1, endDate: 1, meetingPoint: 1 } }).toArray(),
    db.collection(C.payments).find({ bookingId: { $in: bookingIds } }).sort({ createdAt: -1 }).toArray(),
  ]);
  const bookingById = new Map(bookings.map((booking) => [String(booking._id), booking]));
  const packageById = new Map(packages.map((pkg) => [String(pkg._id), pkg]));
  const departureById = new Map(departures.map((departure) => [String(departure._id), departure]));
  const paymentByBookingId = new Map<string, Document>();
  for (const payment of payments) {
    const key = String(payment.bookingId);
    if (!paymentByBookingId.has(key)) paymentByBookingId.set(key, payment);
  }

  return participants.flatMap((participant) => {
    const booking = bookingById.get(String(participant.bookingId));
    if (!booking) return [];
    const pkg = packageById.get(String(booking.packageId));
    const departure = departureById.get(String(booking.departureId));
    const contact = booking.contact as Document;
    const emergencyContact = participant.emergencyContact as Document | null | undefined;
    const payment = paymentByBookingId.get(String(booking._id));
    const counts = booking.participantCounts as Document;
    const groupSize = [counts.adult, counts.child, counts.infant]
      .reduce<number>((sum, value) => sum + (typeof value === 'number' ? value : Number(value)), 0);
    return [{
      id: String(participant._id),
      bookingId: String(booking._id),
      bookingRef: String(booking.reference),
      bookingStatus: String(booking.status),
      name: String(participant.name),
      passengerType: String(participant.type),
      mobile: typeof participant.mobile === 'string' ? participant.mobile : String(contact.mobile),
      email: String(contact.email),
      tourTitle: typeof pkg?.title === 'string' ? pkg.title : 'Tour package unavailable',
      destination: typeof pkg?.destination === 'string' ? pkg.destination : '—',
      departureDate: iso(departure?.startDate),
      endDate: iso(departure?.endDate),
      meetingPoint: typeof departure?.meetingPoint === 'string' ? departure.meetingPoint : '—',
      groupSize,
      roomLabel: typeof participant.roomLabel === 'string' ? participant.roomLabel : '',
      seatLabel: typeof participant.seatLabel === 'string' ? participant.seatLabel : '',
      arrivalStatus: String(participant.arrivalStatus ?? 'Pending'),
      paymentStatus: payment ? String(payment.status) : 'Not recorded',
      emergencyContact: emergencyContact ? {
        name: typeof emergencyContact.name === 'string' ? emergencyContact.name : '',
        mobile: typeof emergencyContact.mobile === 'string' ? emergencyContact.mobile : '',
      } : null,
      registeredAt: iso(participant.createdAt),
    }];
  });
}

export async function GET(request: Request) {
  return runAdminBookingRoute(request, async ({ db }) => listParticipants(db));
}

export async function PATCH(request: Request) {
  return runAdminBookingRoute(request, async ({ db, actor, correlation }) => {
    const input = await parseJsonBody(request, z.object({
      participantId: z.string().regex(/^[a-f0-9]{24}$/i),
      arrivalStatus: z.enum(['Pending', 'Present', 'Absent']),
    }).strict());
    const participantId = new ObjectId(input.participantId);
    const session = db.client.startSession();
    try {
      await session.withTransaction(async () => {
        const participant = await db.collection(C.participants).findOne({ _id: participantId }, { session });
        if (!participant) throw new ApiError('NOT_FOUND', 'Participant not found.');
        const booking = await db.collection(C.bookings).findOne(
          { _id: participant.bookingId, status: 'Confirmed' },
          { session, projection: { _id: 1 } },
        );
        if (!booking) throw new ApiError('CONFLICT', 'Only participants on confirmed bookings can be checked in.');
        await db.collection(C.participants).updateOne(
          { _id: participantId, bookingId: booking._id },
          { $set: { arrivalStatus: input.arrivalStatus, updatedAt: new Date() } },
          { session },
        );
        await recordAudit({
          actorId: actor.id,
          actorType: 'staff',
          actorRole: actor.role,
          action: 'participant.arrival.updated',
          targetType: 'participant',
          targetId: input.participantId,
          outcome: 'success',
          correlationId: correlation,
          detail: { arrivalStatus: input.arrivalStatus },
        }, { db, session });
      });
    } finally {
      await session.endSession();
    }
    return { id: input.participantId, arrivalStatus: input.arrivalStatus };
  });
}

export function OPTIONS(request: Request) {
  return adminBookingOptions(request);
}
