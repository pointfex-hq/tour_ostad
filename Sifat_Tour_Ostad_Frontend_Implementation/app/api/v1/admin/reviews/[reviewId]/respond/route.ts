import { ObjectId } from 'mongodb';
import { respondToReview } from '@/lib/reviews/review-repository';
import { reviewOptions, runAdminReviewRoute } from '@/lib/reviews/review-route';
import { reviewResponseSchema } from '@/lib/reviews/review-validation';
import { recordAudit } from '@/lib/server/audit';
import { ApiError } from '@/lib/server/api-envelope';
import { parseJsonBody } from '@/lib/server/validate';

export const runtime = 'nodejs';
export const dynamic = 'force-dynamic';

export async function POST(request: Request, context: RouteContext<'/api/v1/admin/reviews/[reviewId]/respond'>) {
  return runAdminReviewRoute(request, 'admin-review-response', async ({ db, actor, correlation }) => {
    if (!ObjectId.isValid(actor.id)) throw new ApiError('UNAUTHORIZED', 'Administrator identity is invalid.');
    const { reviewId } = await context.params;
    const input = await parseJsonBody(request, reviewResponseSchema);
    const review = await respondToReview(db, reviewId, input.response, new ObjectId(actor.id));
    recordAudit({
      actorId: actor.id,
      actorType: 'staff',
      actorRole: actor.role,
      action: 'review.responded',
      targetType: 'review',
      targetId: review.id,
      outcome: 'success',
      correlationId: correlation,
      detail: { status: review.status },
    });
    return { data: review };
  });
}

export function OPTIONS(request: Request) {
  return reviewOptions(request);
}
