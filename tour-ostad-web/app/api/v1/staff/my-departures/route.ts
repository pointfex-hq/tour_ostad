import { ObjectId } from 'mongodb';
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
  const ids = await db.collection(C.staffAssignments).distinct('departureId', {
    staffId: staff._id, status: { $in: ['Assigned', 'CheckedIn'] },
  });
  const departures = await db.collection(C.departures).find({ _id: { $in: ids } },
    { projection: { packageId: 1, startDate: 1, endDate: 1, meetingPoint: 1, status: 1 } }).sort({ startDate: 1 }).toArray();
  return ok(departures.map(({ _id, ...row }) => ({ id: _id, ...row })), { requestId });
});
