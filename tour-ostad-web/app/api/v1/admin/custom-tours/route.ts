import { ObjectId } from 'mongodb';
import { z } from 'zod';
import { workspaceAccess } from '@/lib/server/workspace-access';
import { stages } from '@/lib/custom-plan';
import { getDatabase } from '@/lib/db/get-database';
import { parseJsonBody } from '@/lib/server/validate';
import { ok, fail, correlationId, ApiError } from '@/lib/server/api-envelope';
export async function GET(request: Request) {
  try {
    workspaceAccess(request, 'admin');
    const db = await getDatabase();
    const cursor = new URL(request.url).searchParams.get('before');
    const filter =
      cursor && ObjectId.isValid(cursor)
        ? { _id: { $lt: new ObjectId(cursor) } }
        : {};
    const response = ok(
      await db
        .collection('customTours')
        .find(filter)
        .sort({ _id: -1 })
        .limit(50)
        .toArray(),
    );
    response.headers.set('Cache-Control', 'private, no-store');
    return response;
  } catch (error) {
    return fail(error, correlationId(request));
  }
}
export async function PATCH(request: Request) {
  try {
    workspaceAccess(request, 'admin');
    const { id, status, previous } = await parseJsonBody(
      request,
      z.object({
        id: z.string().regex(/^[a-f0-9]{24}$/),
        status: z.enum(stages),
        previous: z.enum(stages),
      }),
    );
    const db = await getDatabase();
    const result = await db
      .collection('customTours')
      .updateOne(
        { _id: new ObjectId(id), status: previous },
        { $set: { status, updatedAt: new Date() } },
      );
    if (!result.matchedCount)
      throw new ApiError('CONFLICT', 'Request changed. Refresh the list.');
    return ok({ id, status });
  } catch (error) {
    return fail(error, correlationId(request));
  }
}
