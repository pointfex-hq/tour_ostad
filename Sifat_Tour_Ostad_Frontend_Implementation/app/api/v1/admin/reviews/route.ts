import { listAdminReviews } from '@/lib/reviews/review-repository';
import { reviewOptions, runAdminReviewRoute } from '@/lib/reviews/review-route';
import { adminReviewQuerySchema } from '@/lib/reviews/review-validation';
import { ApiError } from '@/lib/server/api-envelope';

export const runtime = 'nodejs';
export const dynamic = 'force-dynamic';

export async function GET(request: Request) {
  return runAdminReviewRoute(request, 'admin-review-list', async ({ db }) => {
    const parsed = adminReviewQuerySchema.safeParse(Object.fromEntries(new URL(request.url).searchParams));
    if (!parsed.success) {
      throw new ApiError(
        'VALIDATION_ERROR',
        'Invalid review filters.',
        Object.fromEntries(parsed.error.issues.map((issue) => [issue.path.join('.') || 'query', issue.message])),
      );
    }
    const result = await listAdminReviews(db, parsed.data);
    return {
      data: result.reviews,
      meta: { total: result.total, page: result.page, pageSize: result.pageSize, totalPages: result.totalPages },
    };
  });
}

export function OPTIONS(request: Request) {
  return reviewOptions(request);
}
