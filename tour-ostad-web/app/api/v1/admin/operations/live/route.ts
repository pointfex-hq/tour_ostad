import { getDatabase } from '@/lib/db/get-database';
import { COLLECTIONS as C } from '@/lib/db/collection-names';
import { requireAdminActor } from '@/lib/server/admin-actor';
import { ok, withApi } from '@/lib/server/api-envelope';

export const GET = withApi(async (request, requestId) => {
  await requireAdminActor(request);
  const db = await getDatabase();
  const tours = await db.collection(C.departures).aggregate([
    { $match: { status: 'InProgress' } },
    { $lookup: { from: 'departureCheckpoints', localField: '_id', foreignField: 'departureId', as: 'checkpoints',
      pipeline: [{ $project: { status: 1, updatedAt: 1 } }] } },
    { $project: { departureId: '$_id', _id: 0, packageId: 1, startDate: 1, endDate: 1,
      total: { $size: '$checkpoints' }, done: { $size: { $filter: { input: '$checkpoints', cond: { $eq: ['$$this.status', 'done'] } } } },
      latestUpdate: { $max: '$checkpoints.updatedAt' } } },
    { $sort: { startDate: 1, departureId: 1 } },
  ]).toArray();
  return ok(tours, { requestId });
});
