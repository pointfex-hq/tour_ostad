import { Long, ObjectId } from 'mongodb';
import { sessionActor } from '@/lib/server/admin-actor';
import { ApiError, ok, withApi } from '@/lib/server/api-envelope';
import { getDatabase } from '@/lib/db/get-database';
import { COLLECTIONS as C } from '@/lib/db/collection-names';

export const GET = withApi(async (request, requestId) => {
  const actor = await sessionActor(request);
  if (!actor.roles.some(role => ['Staff', 'Guide', 'TourManager'].includes(role))) throw new ApiError('FORBIDDEN', 'Staff role required.');
  const db = await getDatabase();
  const staff = await db.collection(C.staff).findOne({ userId: new ObjectId(actor.id), status: 'Active' });
  if (!staff) throw new ApiError('FORBIDDEN', 'Active staff profile required.');
  const assignments = await db.collection(C.staffAssignments).find({
    staffId: staff._id,
    status: { $in: ['Assigned', 'CheckedIn'] },
  }).sort({ startsAt: 1, _id: 1 }).toArray();
  const departures = await db.collection(C.departures).find(
    {
      _id: { $in: assignments.map((assignment) => assignment.departureId as ObjectId) },
      status: { $in: ['Published', 'Scheduled', 'InProgress'] },
    },
    { projection: { packageId: 1, startDate: 1, endDate: 1, meetingPoint: 1, status: 1, capacity: 1, confirmedSeats: 1 } },
  ).sort({ startDate: 1 }).toArray();
  const packageIds = [...new Map(departures.map((departure) => [
    (departure.packageId as ObjectId).toHexString(),
    departure.packageId as ObjectId,
  ])).values()];
  const packages = await db.collection(C.packages).find(
    { _id: { $in: packageIds } },
    { projection: { slug: 1, title: 1, destination: 1, durationDays: 1 } },
  ).toArray();
  const packageById = new Map(packages.map((item) => [item._id.toHexString(), item]));
  const assignmentByDeparture = new Map(
    assignments.map((assignment) => [(assignment.departureId as ObjectId).toHexString(), assignment]),
  );
  const count = (value: unknown, field: string) => {
    if (value instanceof Long) return value.toNumber();
    if (typeof value === 'number' && Number.isInteger(value)) return value;
    throw new ApiError('SERVICE_ERROR', `Stored departure ${field} is invalid.`);
  };

  return ok(departures.map((departure) => {
    const id = (departure._id as ObjectId).toHexString();
    const packageId = (departure.packageId as ObjectId).toHexString();
    const packageDetails = packageById.get(packageId);
    const assignment = assignmentByDeparture.get(id);
    return {
      id,
      packageId,
      packageSlug: packageDetails?.slug ?? '',
      tourTitle: packageDetails?.title ?? 'Tour',
      destination: packageDetails?.destination ?? '',
      durationDays: count(packageDetails?.durationDays, 'duration'),
      startDate: (departure.startDate as Date).toISOString(),
      endDate: (departure.endDate as Date).toISOString(),
      meetingPoint: departure.meetingPoint as string,
      status: departure.status as string,
      capacity: count(departure.capacity, 'capacity'),
      confirmedSeats: count(departure.confirmedSeats, 'confirmed seats'),
      assignmentRole: (assignment?.assignmentRole as string | undefined) ?? '',
      assignmentStatus: (assignment?.status as string | undefined) ?? '',
    };
  }), { requestId });
});
