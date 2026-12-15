import { runAdminNotificationRoute, adminNotificationOptions } from '@/lib/notifications/admin-notification-route';
import { EmailDeliveryError } from '@/lib/notifications/email-sender';
import { sendTestEmail } from '@/lib/notifications/gmail-email-sender';
import { recordAudit } from '@/lib/server/audit';
import { ApiError } from '@/lib/server/api-envelope';
import { parseJsonBody } from '@/lib/server/validate';
import { z } from 'zod';

export const runtime = 'nodejs';
export const dynamic = 'force-dynamic';

const testSchema = z.object({ to: z.string().trim().email().max(254).toLowerCase() });

export async function POST(request: Request) {
  return runAdminNotificationRoute(request, 'admin-email-test', async ({ db, actor, correlation }) => {
    const { to } = await parseJsonBody(request, testSchema);
    try {
      await sendTestEmail(db, to);
    } catch (error) {
      if (error instanceof EmailDeliveryError) {
        await recordEmailTest(actor, correlation, 'failure', error.code);
        throw new ApiError('SERVICE_ERROR', error.message);
      }
      throw error;
    }

    await recordEmailTest(actor, correlation, 'success', undefined, to);
    return { data: { sent: true } };
  }, 'email.settings.access.denied');
}

async function recordEmailTest(
  actor: { id: string; role: 'admin' },
  correlation: string,
  outcome: 'success' | 'failure',
  reason?: string,
  to?: string,
) {
  await recordAudit({
    actorId: actor.id,
    actorType: 'staff',
    actorRole: actor.role,
    action: 'email.test.sent',
    targetType: 'email_settings',
    targetId: 'primary',
    outcome,
    ...(reason ? { reason } : {}),
    correlationId: correlation,
    ...(to ? { detail: { recipient: maskEmail(to) } } : {}),
  });
}

function maskEmail(email: string): string {
  const [local, domain] = email.split('@');
  return `${local?.slice(0, 1) ?? '*'}***@${domain ?? ''}`;
}

export function OPTIONS(request: Request) {
  return adminNotificationOptions(request);
}
