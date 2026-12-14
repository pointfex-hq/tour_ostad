import { workspaceAccess } from '@/lib/server/workspace-access';
import { getDatabase } from '@/lib/db/get-database';
import { ApiError, ok, fail, correlationId } from '@/lib/server/api-envelope';
import { ObjectId } from 'mongodb';
import { getDashboardStats } from '@/lib/dashboard/dashboard-repository';
import { dashboardQuerySchema } from '@/lib/dashboard/dashboard-validation';

export const runtime = 'nodejs';
export const dynamic = 'force-dynamic';

export async function GET(request: Request) {
  const correlation = correlationId(request);
  try {
    workspaceAccess(request, 'admin');
    const parsed = dashboardQuerySchema.safeParse(Object.fromEntries(new URL(request.url).searchParams));
    if (!parsed.success) {
      throw new ApiError(
        'VALIDATION_ERROR',
        'Invalid dashboard reporting period.',
        Object.fromEntries(parsed.error.issues.map(issue => [issue.path.join('.') || 'query', issue.message])),
      );
    }
    return ok(await getDashboardStats(await getDatabase(), parsed.data), { correlationId: correlation });
  } catch (e) {
    return fail(e, correlation);
  }
}
export async function PATCH(request: Request) {
  try {
    workspaceAccess(request, 'admin');
    const { id, kind } = await request.json();
    if (!ObjectId.isValid(id) || !['tasks', 'incidents'].includes(kind))
      throw new ApiError('VALIDATION_ERROR', 'Invalid item.');
    const db = await getDatabase();
    const updated = await db.collection(kind).updateOne(
      { _id: new ObjectId(id) },
      {
        $set: {
          status: kind === 'tasks' ? 'Completed' : 'Resolved',
          updatedAt: new Date(),
        },
      },
    );
    if (!updated.matchedCount)
      throw new ApiError('NOT_FOUND', 'Item unavailable.');
    return ok({ id });
  } catch (e) {
    return fail(e, correlationId(request));
  }
}
