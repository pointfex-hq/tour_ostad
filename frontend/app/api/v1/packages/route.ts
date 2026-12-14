import { listPublicPackages } from '@/lib/catalog/catalog-repository';
import { catalogQuerySchema, normalizeCatalogQuery } from '@/lib/catalog/catalog-validation';
import { getDatabase } from '@/lib/db/get-database';
import { ApiError, correlationId, fail, ok } from '@/lib/server/api-envelope';
import { applyCors, handlePreflight } from '@/lib/server/cors';
import { applyRateLimitHeaders, enforceRateLimit } from '@/lib/server/rate-limit';

export const runtime = 'nodejs';
export const dynamic = 'force-dynamic';

export async function GET(request: Request) {
  const preflight = handlePreflight(request);
  if (preflight) return preflight;
  const correlation = correlationId(request);
  try {
    const limit = enforceRateLimit(request, 'public-catalog', 180);
    const parsed = catalogQuerySchema.safeParse(Object.fromEntries(new URL(request.url).searchParams));
    if (!parsed.success) {
      throw new ApiError(
        'VALIDATION_ERROR',
        'Invalid catalog filters.',
        Object.fromEntries(parsed.error.issues.map((issue) => [issue.path.join('.') || 'query', issue.message])),
      );
    }
    const result = await listPublicPackages(await getDatabase(), normalizeCatalogQuery(parsed.data));
    const response = ok(result.packages, {
      correlationId: correlation,
      page: result.page,
      pageSize: result.pageSize,
      total: result.total,
      totalPages: result.totalPages,
    });
    response.headers.set('Cache-Control', 'public, s-maxage=60, stale-while-revalidate=300');
    applyRateLimitHeaders(response, limit);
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
