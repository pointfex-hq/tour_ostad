import { getDatabase } from '@/lib/db/get-database';
import { listPublicReviews } from '@/lib/reviews/review-repository';
import { publicReviewQuerySchema } from '@/lib/reviews/review-validation';
import { ApiError, correlationId, fail, ok } from '@/lib/server/api-envelope';
import { applyCors, handlePreflight } from '@/lib/server/cors';
import { applyRateLimitHeaders, enforceRateLimit } from '@/lib/server/rate-limit';

export const runtime = 'nodejs';
export const dynamic = 'force-dynamic';

export async function GET(request: Request, context: RouteContext<'/api/v1/packages/[packageId]/reviews'>) {
  const correlation = correlationId(request);
  try {
    const rateLimit = enforceRateLimit(request, 'public-reviews', 180);
    const parsed = publicReviewQuerySchema.safeParse(Object.fromEntries(new URL(request.url).searchParams));
    if (!parsed.success) throw new ApiError('VALIDATION_ERROR', 'Invalid review pagination.');
    const { packageId } = await context.params;
    const result = await listPublicReviews(await getDatabase(), packageId, parsed.data.page, parsed.data.pageSize);
    const response = ok(result.reviews, {
      correlationId: correlation,
      average: result.average,
      count: result.count,
      page: result.page,
      pageSize: result.pageSize,
      totalPages: result.totalPages,
    });
    response.headers.set('Cache-Control', 'public, max-age=60, stale-while-revalidate=300');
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
