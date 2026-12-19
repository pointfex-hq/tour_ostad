import { ObjectId } from 'mongodb';
import { COLLECTIONS as C } from '@/lib/db/collection-names';
import { getDatabase } from '@/lib/db/get-database';
import { ApiError, correlationId, fail, ok } from '@/lib/server/api-envelope';
import { requireAdminActor } from '@/lib/server/admin-actor';

export async function GET(
  request: Request,
  { params }: { params: Promise<{ staffId: string }> },
) {
  const requestId = correlationId(request);
  try {
    await requireAdminActor(request);
    const { staffId } = await params;
    if (!ObjectId.isValid(staffId)) throw new ApiError('NOT_FOUND', 'Staff member not found.');

    const db = await getDatabase();
    const staff = await db.collection(C.staff).findOne(
      { _id: new ObjectId(staffId), deletedAt: { $exists: false } },
      { projection: { _id: 1 } },
    );
    if (!staff) throw new ApiError('NOT_FOUND', 'Staff member not found.');

    const assignments = await db.collection(C.staffAssignments)
      .find({ staffId: staff._id })
      .sort({ startsAt: 1, _id: 1 })
      .toArray();
    const departures = await db.collection(C.departures).find(
      { _id: { $in: assignments.map((assignment) => assignment.departureId as ObjectId) } },
      { projection: { packageId: 1, startDate: 1, endDate: 1, meetingPoint: 1 } },
    ).toArray();
    const departureById = new Map(departures.map((departure) => [departure._id.toHexString(), departure]));
    const packageIds = [...new Map(departures.map((departure) => [
      (departure.packageId as ObjectId).toHexString(),
      departure.packageId as ObjectId,
    ])).values()];
    const packages = await db.collection(C.packages).find(
      { _id: { $in: packageIds } },
      { projection: { title: 1 } },
    ).toArray();
    const packageById = new Map(packages.map((item) => [item._id.toHexString(), item.title as string]));

    return ok(assignments.map((assignment) => {
      const departure = departureById.get((assignment.departureId as ObjectId).toHexString());
      if (!departure) throw new ApiError('SERVICE_ERROR', 'A staff assignment references a missing departure.');
      const packageId = (departure.packageId as ObjectId).toHexString();
      return {
        id: (assignment._id as ObjectId).toHexString(),
        departureId: (assignment.departureId as ObjectId).toHexString(),
        packageId,
        tourTitle: packageById.get(packageId) ?? 'Tour',
        startDate: (departure.startDate as Date).toISOString(),
        endDate: (departure.endDate as Date).toISOString(),
        meetingPoint: departure.meetingPoint as string,
        assignmentRole: assignment.assignmentRole as string,
        status: assignment.status as string,
        checkedInAt: assignment.checkedInAt instanceof Date ? assignment.checkedInAt.toISOString() : null,
      };
    }), { requestId });
  } catch (error) {
    return fail(error, requestId);
  }
}
