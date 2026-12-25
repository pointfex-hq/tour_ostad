import { ObjectId } from 'mongodb';
import { z } from 'zod';
import { COLLECTIONS } from '@/lib/db/collection-names';
import { runAdminNotificationRoute, adminNotificationOptions } from '@/lib/notifications/admin-notification-route';
import {
  encryptEmailCredential,
  parseEmailCredentialEncryptionKey,
} from '@/lib/notifications/email-credentials';
import { EMAIL_SETTINGS_KEY, findEmailSettings, saveEmailSettings } from '@/lib/notifications/email-settings';
import { ApiError } from '@/lib/server/api-envelope';
import { requireCurrentAdminPassword } from '@/lib/server/admin-actor';
import { getEnv } from '@/lib/server/env';
import { recordAudit } from '@/lib/server/audit';
import { parseJsonBody } from '@/lib/server/validate';

export const runtime = 'nodejs';
export const dynamic = 'force-dynamic';

const updateSchema = z.object({
  currentPassword: z.string().max(128),
  senderEmail: z.string().trim().email().max(254).toLowerCase(),
  appPassword: z.string().max(256).optional(),
});

export async function GET(request: Request) {
  return runAdminNotificationRoute(request, 'admin-email-settings-read', async ({ db }) => {
    const [settings, pendingCount] = await Promise.all([
      findEmailSettings(db),
      db.collection(COLLECTIONS.notifications).countDocuments({ channel: 'Email', status: 'Queued' }),
    ]);
    const encryptionKeyConfigured = Boolean(
      parseEmailCredentialEncryptionKey(getEnv().emailCredentialEncryptionKey),
    );
    return {
      data: {
        configured: Boolean(settings),
        deliveryReady: Boolean(settings && encryptionKeyConfigured),
        encryptionKeyConfigured,
        senderEmail: settings?.senderEmail ?? '',
        updatedAt: settings?.updatedAt ?? null,
        pendingCount,
      },
    };
  }, 'email.settings.access.denied');
}

export async function PUT(request: Request) {
  return runAdminNotificationRoute(request, 'admin-email-settings-write', async ({ db, actor, correlation }) => {
    const input = await parseJsonBody(request, updateSchema);
    await requireCurrentAdminPassword(db, actor.id, input.currentPassword);
    const key = parseEmailCredentialEncryptionKey(getEnv().emailCredentialEncryptionKey);
    if (!key) {
      throw new ApiError('SERVICE_ERROR', 'Email credential encryption is not configured on the server.');
    }

    const existing = await findEmailSettings(db);
    const appPassword = input.appPassword?.replace(/\s+/g, '') ?? '';
    const encryptedAppPassword = appPassword
      ? encryptEmailCredential(appPassword, key)
      : existing?.encryptedAppPassword;
    if (!encryptedAppPassword) {
      throw new ApiError('VALIDATION_ERROR', 'Enter a Gmail app password to configure email delivery.');
    }

    await saveEmailSettings(db, {
      senderEmail: input.senderEmail,
      encryptedAppPassword,
      updatedBy: new ObjectId(actor.id),
    });
    await recordAudit({
      actorId: actor.id,
      actorType: 'staff',
      actorRole: actor.role,
      action: 'email.settings.updated',
      targetType: 'email_settings',
      targetId: EMAIL_SETTINGS_KEY,
      outcome: 'success',
      correlationId: correlation,
      detail: {
        senderEmail: input.senderEmail,
        appPasswordReplaced: Boolean(appPassword),
      },
    });

    const [settings, pendingCount] = await Promise.all([
      findEmailSettings(db),
      db.collection(COLLECTIONS.notifications).countDocuments({ channel: 'Email', status: 'Queued' }),
    ]);
    return {
      data: {
        configured: Boolean(settings),
        deliveryReady: Boolean(settings),
        encryptionKeyConfigured: true,
        senderEmail: settings?.senderEmail ?? input.senderEmail,
        updatedAt: settings?.updatedAt ?? new Date(),
        pendingCount,
      },
    };
  }, 'email.settings.access.denied');
}

export function OPTIONS(request: Request) {
  return adminNotificationOptions(request);
}
