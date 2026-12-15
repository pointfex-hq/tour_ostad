import { COLLECTIONS } from '@/lib/db/collection-names';
import { runAdminNotificationRoute, adminNotificationOptions } from '@/lib/notifications/admin-notification-route';
import { deliverQueuedEmails } from '@/lib/notifications/gmail-email-sender';
import { EMAIL_SETTINGS_KEY } from '@/lib/notifications/email-settings';
import { recordAudit } from '@/lib/server/audit';

export const runtime = 'nodejs';
export const dynamic = 'force-dynamic';

export async function POST(request: Request) {
  return runAdminNotificationRoute(request, 'admin-email-deliver', async ({ db, actor, correlation }) => {
    const result = await deliverQueuedEmails(db, 100);
    const pendingCount = await db.collection(COLLECTIONS.notifications).countDocuments({
      channel: 'Email',
      status: 'Queued',
    });
    await recordAudit({
      actorId: actor.id,
      actorType: 'staff',
      actorRole: actor.role,
      action: 'email.queue.processed',
      targetType: 'email_settings',
      targetId: EMAIL_SETTINGS_KEY,
      outcome: result.failed > 0 ? 'failure' : 'success',
      correlationId: correlation,
      detail: { ...result, pendingCount },
    });
    return { data: { ...result, pendingCount } };
  }, 'email.settings.access.denied');
}

export function OPTIONS(request: Request) {
  return adminNotificationOptions(request);
}
