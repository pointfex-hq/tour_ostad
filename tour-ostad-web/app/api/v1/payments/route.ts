import { ObjectId } from 'mongodb';
import { listAccountPayments } from '@/lib/account/account-repository';
import { getDatabase } from '@/lib/db/get-database';
import { ApiError, ok, withApi } from '@/lib/server/api-envelope';
import { sessionActor } from '@/lib/server/admin-actor';

export const runtime = 'nodejs';
export const dynamic = 'force-dynamic';

export const GET = withApi(async (request, requestId) => {
  const actor = await sessionActor(request);
  if (!actor.roles.includes('Customer')) {
    throw new ApiError('FORBIDDEN', 'Customer account access is required.');
  }
  const payments = await listAccountPayments(await getDatabase(), new ObjectId(actor.id));
  const response = ok(payments, { requestId });
  response.headers.set('Cache-Control', 'private, no-store');
  return response;
});
