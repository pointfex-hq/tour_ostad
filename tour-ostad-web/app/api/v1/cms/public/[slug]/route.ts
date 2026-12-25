import { getPublicCmsContent } from '@/lib/cms/cms-repository';
import { cmsLanguageQuerySchema } from '@/lib/cms/cms-validation';
import { getDatabase } from '@/lib/db/get-database';
import { ApiError, correlationId, fail, ok } from '@/lib/server/api-envelope';
import { applyCors, handlePreflight } from '@/lib/server/cors';
import { applyRateLimitHeaders, enforceRateLimit } from '@/lib/server/rate-limit';

export const runtime = 'nodejs';
export const dynamic = 'force-dynamic';

export async function GET(request: Request, context: RouteContext<'/api/v1/cms/public/[slug]'>) {
  const preflight = handlePreflight(request);
  if (preflight) return preflight;
  const correlation = correlationId(request);
  try {
    const rateLimit = enforceRateLimit(request, 'public-cms', 180);
    const parsed = cmsLanguageQuerySchema.safeParse(Object.fromEntries(new URL(request.url).searchParams));
    if (!parsed.success) throw new ApiError('VALIDATION_ERROR', 'Invalid CMS language.');
    const { slug } = await context.params;
    const content = await getPublicCmsContent(await getDatabase(), slug, parsed.data.lang);
    const response = ok(content, { correlationId: correlation });
    response.headers.set(
      'Cache-Control',
      slug === 'homepage-hero'
        ? 'public, max-age=0, must-revalidate'
        : 'public, max-age=60, stale-while-revalidate=300',
    );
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
