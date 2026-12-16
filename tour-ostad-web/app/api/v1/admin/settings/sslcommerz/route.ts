import { ObjectId } from 'mongodb';
import { z } from 'zod';
import { adminNotificationOptions, runAdminNotificationRoute } from '@/lib/notifications/admin-notification-route';
import {
  encryptPaymentCredential,
  parsePaymentCredentialEncryptionKey,
} from '@/lib/payments/sslcommerz-credentials';
import {
  findSslCommerzSettings,
  PAYMENT_GATEWAY_SETTINGS_KEY,
  saveSslCommerzSettings,
  toPublicSslCommerzSettings,
} from '@/lib/payments/sslcommerz-settings';
import { ApiError } from '@/lib/server/api-envelope';
import { requireCurrentAdminPassword } from '@/lib/server/admin-actor';
import { getEnv } from '@/lib/server/env';
import { recordAudit } from '@/lib/server/audit';
import { parseJsonBody } from '@/lib/server/validate';

export const runtime = 'nodejs';
export const dynamic = 'force-dynamic';

const updateSchema = z.object({
  currentPassword: z.string().max(128),
  enabled: z.boolean(),
  mode: z.enum(['Sandbox', 'Live']),
  storeId: z.string().trim().min(1).max(100),
  storePassword: z.string().max(256).optional(),
});

export async function GET(request: Request) {
  return runAdminNotificationRoute(request, 'admin-sslcommerz-settings-read', async ({ db }) => {
    const [settings, encryptionKey] = await Promise.all([
      findSslCommerzSettings(db),
      Promise.resolve(parsePaymentCredentialEncryptionKey(getEnv().paymentCredentialEncryptionKey)),
    ]);
    return {
      data: {
        ...toPublicSslCommerzSettings(settings),
        encryptionKeyConfigured: Boolean(encryptionKey),
      },
    };
  }, 'payment.settings.access.denied');
}

export async function PUT(request: Request) {
  return runAdminNotificationRoute(request, 'admin-sslcommerz-settings-write', async ({ db, actor, correlation }) => {
    const input = await parseJsonBody(request, updateSchema);
    await requireCurrentAdminPassword(db, actor.id, input.currentPassword);
    const key = parsePaymentCredentialEncryptionKey(getEnv().paymentCredentialEncryptionKey);
    if (!key) {
      throw new ApiError(
        'SERVICE_ERROR',
        'Payment credential encryption is not configured on the server. Set PAYMENT_CREDENTIAL_ENCRYPTION_KEY.',
      );
    }

    const existing = await findSslCommerzSettings(db);
    const storePassword = input.storePassword?.trim() ?? '';
    const encryptedStorePassword = storePassword
      ? encryptPaymentCredential(storePassword, key)
      : existing?.encryptedStorePassword;
    if (!encryptedStorePassword) {
      throw new ApiError('VALIDATION_ERROR', 'Enter the SSLCommerz Store Password to configure payments.');
    }

    await saveSslCommerzSettings(db, {
      enabled: input.enabled,
      mode: input.mode,
      storeId: input.storeId,
      encryptedStorePassword,
      updatedBy: new ObjectId(actor.id),
    });
    await recordAudit({
      actorId: actor.id,
      actorType: 'staff',
      actorRole: actor.role,
      action: 'payment.sslcommerz_settings.updated',
      targetType: 'payment_gateway_settings',
      targetId: PAYMENT_GATEWAY_SETTINGS_KEY,
      outcome: 'success',
      correlationId: correlation,
      detail: {
        enabled: input.enabled,
        mode: input.mode,
        storeId: input.storeId,
        storePasswordReplaced: Boolean(storePassword),
      },
    });

    return {
      data: {
        ...toPublicSslCommerzSettings(await findSslCommerzSettings(db)),
        encryptionKeyConfigured: true,
      },
    };
  }, 'payment.settings.access.denied');
}

export function OPTIONS(request: Request) {
  return adminNotificationOptions(request);
}
