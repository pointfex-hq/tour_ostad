import { findCompanySettings } from '@/lib/settings/company-settings';
import { companySettingsSchema } from '@/lib/settings/company-settings-validation';
import { getDatabase } from '@/lib/db/get-database';
import { correlationId, fail, ok } from '@/lib/server/api-envelope';
import { applyCors, handlePreflight } from '@/lib/server/cors';
import { applyRateLimitHeaders, enforceRateLimit } from '@/lib/server/rate-limit';

export const runtime = 'nodejs';
export const dynamic = 'force-dynamic';

const publicContactSchema = companySettingsSchema.pick({
  companyName: true,
  brandName: true,
  brandLogoUrl: true,
  supportEmail: true,
  supportPhone: true,
});

export async function GET(request: Request) {
  const preflight = handlePreflight(request);
  if (preflight) return preflight;

  const correlation = correlationId(request);
  try {
    const rateLimit = enforceRateLimit(request, 'public-company-contact', 120);
    const settings = await findCompanySettings(await getDatabase());
    const contact = publicContactSchema.parse({
      companyName: settings.companyName,
      brandName: settings.brandName,
      brandLogoUrl: settings.brandLogoUrl,
      supportEmail: settings.supportEmail,
      supportPhone: settings.supportPhone,
    });
    const response = ok(contact, { correlationId: correlation });
    response.headers.set('Cache-Control', 'no-store');
    applyRateLimitHeaders(response, rateLimit);
    applyCors(request, response);
    return response;
  } catch (error) {
    const response = fail(error, correlation);
    applyCors(request, response);
    return response;
  }
}

export function OPTIONS(request: Request) {
  return handlePreflight(request) ?? new Response(null, { status: 204 });
}
