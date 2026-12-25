import { ObjectId, type Document } from 'mongodb';
import { z } from 'zod';
import { getDatabase } from '@/lib/db/get-database';
import { COLLECTIONS as C } from '@/lib/db/collection-names';
import { ApiError, ok, withApi } from '@/lib/server/api-envelope';
import { sessionActor } from '@/lib/server/admin-actor';
import { parseJsonBody } from '@/lib/server/validate';

const updateSchema = z.object({
  slug: z.string().regex(/^[a-z0-9]+(?:-[a-z0-9]+)*$/).max(120),
  saved: z.boolean(),
}).strict();

export const runtime = 'nodejs';
export const dynamic = 'force-dynamic';

export const GET = withApi(async (request, requestId) => {
  const actor = await sessionActor(request);
  if (!actor.roles.includes('Customer')) {
    throw new ApiError('FORBIDDEN', 'Customer account access is required.');
  }
  const db = await getDatabase();
  const users = db.collection<Document & { savedPackageSlugs?: string[] }>(C.users);
  const user = await users.findOne(
    { _id: new ObjectId(actor.id), status: 'Active' },
    { projection: { savedPackageSlugs: 1 } },
  );
  if (!user) throw new ApiError('UNAUTHORIZED', 'Account is inactive.');
  const savedSlugs = Array.isArray(user.savedPackageSlugs)
    ? user.savedPackageSlugs.filter((slug): slug is string => typeof slug === 'string')
    : [];
  const response = ok(savedSlugs, { requestId });
  response.headers.set('Cache-Control', 'private, no-store');
  return response;
});

export const PATCH = withApi(async (request, requestId) => {
  const actor = await sessionActor(request);
  if (!actor.roles.includes('Customer')) {
    throw new ApiError('FORBIDDEN', 'Customer account access is required.');
  }
  const input = await parseJsonBody(request, updateSchema);
  const db = await getDatabase();
  const users = db.collection<Document & { savedPackageSlugs?: string[] }>(C.users);
  if (input.saved) {
    const pkg = await db.collection(C.packages).findOne(
      { slug: input.slug, status: 'Published' },
      { projection: { _id: 1 } },
    );
    if (!pkg) throw new ApiError('NOT_FOUND', 'This tour is not available to save.');
  }
  const savedSlugsExpression = input.saved
    ? { $setUnion: [{ $ifNull: ['$savedPackageSlugs', []] }, [input.slug]] }
    : {
        $filter: {
          input: { $ifNull: ['$savedPackageSlugs', []] },
          as: 'savedSlug',
          cond: { $ne: ['$$savedSlug', input.slug] },
        },
      };
  const user = await users.findOneAndUpdate(
    { _id: new ObjectId(actor.id), status: 'Active' },
    [{ $set: { savedPackageSlugs: savedSlugsExpression, updatedAt: new Date() } }],
    { projection: { savedPackageSlugs: 1 }, returnDocument: 'after' },
  );
  if (!user) throw new ApiError('UNAUTHORIZED', 'Account is inactive.');
  const savedSlugs = Array.isArray(user.savedPackageSlugs)
    ? user.savedPackageSlugs.filter((slug): slug is string => typeof slug === 'string')
    : [];
  return ok(savedSlugs, { requestId });
});
