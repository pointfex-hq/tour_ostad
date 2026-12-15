import { adminNotificationOptions, runAdminNotificationRoute } from '@/lib/notifications/admin-notification-route';
import { retryFailedNotification } from '@/lib/notifications/notification-log-repository';
import { recordAudit } from '@/lib/server/audit';

export const runtime = 'nodejs';
export const dynamic = 'force-dynamic';

export async function POST(
  request: Request,
  context: RouteContext<'/api/v1/admin/notifications/[notificationId]/retry'>,
) {
  return runAdminNotificationRoute(request, 'admin-notification-retry', async ({ db, actor, correlation }) => {
    const { notificationId } = await context.params;
    let notification: Awaited<ReturnType<typeof retryFailedNotification>>;
    try {
      notification = await retryFailedNotification(db, notificationId);
    } catch (error) {
      await recordAudit({
        actorId: actor.id,
        actorType: 'staff',
        actorRole: actor.role,
        action: 'notification.retry.rejected',
        targetType: 'notification',
        targetId: notificationId,
        outcome: 'failure',
        reason: error instanceof Error ? error.message : 'Notification retry failed.',
        correlationId: correlation,
      });
      throw error;
    }
    await recordAudit({
      actorId: actor.id,
      actorType: 'staff',
      actorRole: actor.role,
      action: 'notification.retry.queued',
      targetType: 'notification',
      targetId: notification.id,
      outcome: 'success',
      correlationId: correlation,
      detail: {
        eventId: notification.eventId,
        attemptCount: notification.attemptCount,
        maxAttempts: notification.maxAttempts,
      },
    });
    return { data: notification };
  });
}

export function OPTIONS(request: Request) {
  return adminNotificationOptions(request);
}
