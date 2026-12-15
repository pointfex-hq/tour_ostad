import { adminNotificationOptions, runAdminNotificationRoute } from '@/lib/notifications/admin-notification-route';
import { listNotificationLogs } from '@/lib/notifications/notification-log-repository';
import { notificationLogQuerySchema } from '@/lib/notifications/notification-log-validation';
import { recordAudit } from '@/lib/server/audit';
import { ApiError } from '@/lib/server/api-envelope';

export const runtime = 'nodejs';
export const dynamic = 'force-dynamic';

export async function GET(request: Request) {
  return runAdminNotificationRoute(request, 'admin-notification-log', async ({ db, actor, correlation }) => {
    const parsed = notificationLogQuerySchema.safeParse(Object.fromEntries(new URL(request.url).searchParams));
    if (!parsed.success) {
      throw new ApiError(
        'VALIDATION_ERROR',
        'Invalid notification log filters.',
        Object.fromEntries(parsed.error.issues.map((issue) => [issue.path.join('.') || 'query', issue.message])),
      );
    }
    const result = await listNotificationLogs(db, parsed.data);
    await recordAudit({
      actorId: actor.id,
      actorType: 'staff',
      actorRole: actor.role,
      action: 'notification.log.viewed',
      targetType: 'notification',
      targetId: 'log',
      outcome: 'success',
      correlationId: correlation,
      detail: { filters: parsed.data, resultCount: result.notifications.length },
    });
    return {
      data: result.notifications,
      meta: {
        page: result.page,
        pageSize: result.pageSize,
        total: result.total,
        totalPages: result.totalPages,
      },
    };
  });
}

export function OPTIONS(request: Request) {
  return adminNotificationOptions(request);
}
