import { ObjectId } from 'mongodb';
import {
  adminNotificationOptions,
  runAdminNotificationRoute,
} from '@/lib/notifications/admin-notification-route';
import {
  COMPANY_SETTINGS_KEY,
  findCompanySettings,
  saveCompanySettings,
} from '@/lib/settings/company-settings';
import { companySettingsSchema } from '@/lib/settings/company-settings-validation';
import { requireCurrentAdminPassword } from '@/lib/server/admin-actor';
import { recordAudit } from '@/lib/server/audit';
import { parseJsonBody } from '@/lib/server/validate';
import { z } from 'zod';

export const runtime = 'nodejs';
export const dynamic = 'force-dynamic';

const updateSchema = companySettingsSchema.extend({
  currentPassword: z.string().max(128),
});

export async function GET(request: Request) {
  return runAdminNotificationRoute(
    request,
    'admin-company-settings-read',
    async ({ db }) => ({ data: await findCompanySettings(db) }),
    'company.settings.access.denied',
  );
}

export async function PUT(request: Request) {
  return runAdminNotificationRoute(
    request,
    'admin-company-settings-write',
    async ({ db, actor, correlation }) => {
      const input = await parseJsonBody(request, updateSchema);
      const { currentPassword, ...settings } = input;
      await requireCurrentAdminPassword(db, actor.id, currentPassword);
      await saveCompanySettings(db, settings, new ObjectId(actor.id));
      await recordAudit({
        actorId: actor.id,
        actorType: 'staff',
        actorRole: actor.role,
        action: 'company.settings.updated',
        targetType: 'company_settings',
        targetId: COMPANY_SETTINGS_KEY,
        outcome: 'success',
        correlationId: correlation,
        detail: { holdDurationMinutes: settings.holdDurationMinutes },
      });
      return { data: await findCompanySettings(db) };
    },
    'company.settings.access.denied',
  );
}

export function OPTIONS(request: Request) {
  return adminNotificationOptions(request);
}
