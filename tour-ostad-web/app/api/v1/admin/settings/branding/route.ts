import { ObjectId } from 'mongodb';
import { companyBrandingSchema } from '@/lib/settings/company-settings-validation';
import {
  COMPANY_SETTINGS_KEY,
  saveCompanyBranding,
} from '@/lib/settings/company-settings';
import { requireCurrentAdminPassword } from '@/lib/server/admin-actor';
import { recordAudit } from '@/lib/server/audit';
import { parseJsonBody } from '@/lib/server/validate';
import {
  adminNotificationOptions,
  runAdminNotificationRoute,
} from '@/lib/notifications/admin-notification-route';
import { z } from 'zod';

export const runtime = 'nodejs';
export const dynamic = 'force-dynamic';

const updateSchema = companyBrandingSchema.extend({
  currentPassword: z.string().max(128),
}).refine(
  (branding) => branding.brandName !== undefined || branding.brandLogoUrl !== undefined,
  'Provide a brand name or logo to update.',
);

export async function PUT(request: Request) {
  return runAdminNotificationRoute(
    request,
    'admin-company-branding-write',
    async ({ db, actor, correlation }) => {
      const input = await parseJsonBody(request, updateSchema);
      await requireCurrentAdminPassword(db, actor.id, input.currentPassword);
      const branding = {
        ...(input.brandName !== undefined ? { brandName: input.brandName } : {}),
        ...(input.brandLogoUrl !== undefined ? { brandLogoUrl: input.brandLogoUrl } : {}),
      };
      await saveCompanyBranding(db, branding, new ObjectId(actor.id));
      await recordAudit({
        actorId: actor.id,
        actorType: 'staff',
        actorRole: actor.role,
        action: 'company.branding.updated',
        targetType: 'company_settings',
        targetId: COMPANY_SETTINGS_KEY,
        outcome: 'success',
        correlationId: correlation,
        detail: {
          ...(branding.brandLogoUrl !== undefined
            ? { logoConfigured: branding.brandLogoUrl !== '' }
            : {}),
          ...(branding.brandName !== undefined
            ? { brandName: branding.brandName }
            : {}),
        },
      });
      return { data: branding };
    },
    'company.branding.access.denied',
  );
}

export function OPTIONS(request: Request) {
  return adminNotificationOptions(request);
}
