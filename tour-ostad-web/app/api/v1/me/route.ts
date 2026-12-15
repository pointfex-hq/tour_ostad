import { MongoServerError, ObjectId } from 'mongodb';
import { z } from 'zod';
import { sessionActor } from '@/lib/server/admin-actor';
import { ApiError, ok, withApi } from '@/lib/server/api-envelope';
import { getDatabase } from '@/lib/db/get-database';
import { COLLECTIONS } from '@/lib/db/collection-names';
import { parseJsonBody } from '@/lib/server/validate';

const profile = z.object({ name: z.string().trim().min(1).max(120).optional(),
  mobile: z.string().regex(/^(?:\+?88)?01[3-9]\d{8}$/).optional(), preferredLanguage: z.enum(['en', 'bn']).optional() })
  .strict().refine(data => Object.keys(data).length > 0);

const handle = withApi(async (request, requestId) => {
  const actor = await sessionActor(request);
  const db = await getDatabase();
  const users = db.collection(COLLECTIONS.users);
  const filter = { _id: new ObjectId(actor.id), status: 'Active' };
  const projection = { name: 1, email: 1, mobile: 1, preferredLanguage: 1 };
  let user;
  if (request.method === 'PATCH') {
    const input = await parseJsonBody(request, profile);
    const mobile = input.mobile && '+88' + input.mobile.slice(-11);
    try {
      user = await users.findOneAndUpdate(filter, { $set: { ...input, ...(mobile && { mobile, mobileNormalized: mobile }),
        updatedAt: new Date() } }, { projection, returnDocument: 'after' });
    } catch (error) {
      if (error instanceof MongoServerError && error.code === 11000) throw new ApiError('CONFLICT', 'Mobile already registered.');
      throw error;
    }
  } else user = await users.findOne(filter, { projection });
  if (!user) throw new ApiError('UNAUTHORIZED', 'Account is inactive.');
  const { _id, ...fields } = user;
  return ok({ id: _id, ...fields, role: ['Admin', 'TourManager', 'Guide', 'Staff', 'Customer'].find(r => actor.roles.includes(r)) }, { requestId });
});

export const GET = handle;
export const PATCH = handle;
