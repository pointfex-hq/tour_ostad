import { adminDataOptions, runAdminDataRoute } from '@/lib/server/admin-data-route';
import { ObjectId } from 'mongodb';
import { getDashboardStats } from '@/lib/dashboard/dashboard-repository';
import { dashboardQuerySchema } from '@/lib/dashboard/dashboard-validation';
import { ApiError } from '@/lib/server/api-envelope';
import { z } from 'zod';
import { parseJsonBody } from '@/lib/server/validate';
import { recordAudit } from '@/lib/server/audit';

export const runtime = 'nodejs';
export const dynamic = 'force-dynamic';

export async function GET(request: Request) {
  return runAdminDataRoute(request, 'admin-dashboard-read', async ({ db }) => {
    const parsed = dashboardQuerySchema.safeParse(Object.fromEntries(new URL(request.url).searchParams));
    if (!parsed.success) {
      throw new ApiError(
        'VALIDATION_ERROR',
        'Invalid dashboard reporting period.',
        Object.fromEntries(parsed.error.issues.map(issue => [issue.path.join('.') || 'query', issue.message])),
      );
    }
    return { data: await getDashboardStats(db, parsed.data) };
  });
}
export async function PATCH(request: Request) {
  return runAdminDataRoute(request, 'admin-dashboard-item-update', async ({ db, actor, correlation }) => {
    const input = await parseJsonBody(request, z.object({
      id: z.string().regex(/^[a-f0-9]{24}$/i),
      kind: z.enum(['tasks', 'incidents']),
    }).strict());
    const itemId = new ObjectId(input.id);
    const updated = await db.collection(input.kind).updateOne(
      { _id: itemId },
      {
        $set: {
          status: input.kind === 'tasks' ? 'Completed' : 'Resolved',
          updatedAt: new Date(),
        },
      },
    );
    if (!updated.matchedCount)
      throw new ApiError('NOT_FOUND', 'Item unavailable.');
    await recordAudit({
      actorId: actor.id,
      actorType: 'staff',
      actorRole: actor.role,
      action: input.kind === 'tasks' ? 'task.completed' : 'incident.resolved',
      targetType: input.kind,
      targetId: input.id,
      outcome: 'success',
      correlationId: correlation,
    });
    return { data: { id: input.id } };
  });
}

export function OPTIONS(request: Request) {
  return adminDataOptions(request);
}
