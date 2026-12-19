import { ObjectId } from 'mongodb';
import { getDatabase } from '@/lib/db/get-database';
import { listAccountBookings } from '@/lib/account/account-repository';
import { ApiError, ok, withApi } from '@/lib/server/api-envelope';
import { sessionActor } from '@/lib/server/admin-actor';

export const runtime = 'nodejs';
export const dynamic = 'force-dynamic';

export const GET = withApi(async (request, requestId) => {
  const actor = await sessionActor(request);
  if (!actor.roles.includes('Customer')) {
    throw new ApiError('FORBIDDEN', 'Customer account access is required.');
  }
  const bookings = await listAccountBookings(await getDatabase(), new ObjectId(actor.id));
  const response = ok(bookings, { requestId });
  response.headers.set('Cache-Control', 'private, no-store');
  return response;
});
