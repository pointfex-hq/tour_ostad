import { ObjectId } from 'mongodb';
import { moderateReview } from '@/lib/reviews/review-repository';
import { reviewOptions, runAdminReviewRoute } from '@/lib/reviews/review-route';
import { reviewModerationSchema } from '@/lib/reviews/review-validation';
import { recordAudit } from '@/lib/server/audit';
import { ApiError } from '@/lib/server/api-envelope';
import { parseJsonBody } from '@/lib/server/validate';

export const runtime = 'nodejs';
export const dynamic = 'force-dynamic';

export async function PATCH(request: Request, context: RouteContext<'/api/v1/admin/reviews/[reviewId]/moderation'>) {
  return runAdminReviewRoute(request, 'admin-review-moderation', async ({ db, actor, correlation }) => {
    if (!ObjectId.isValid(actor.id)) throw new ApiError('UNAUTHORIZED', 'Administrator identity is invalid.');
    const { reviewId } = await context.params;
    const input = await parseJsonBody(request, reviewModerationSchema);
    const review = await moderateReview(db, reviewId, new ObjectId(actor.id), input);
    recordAudit({
      actorId: actor.id,
      actorType: 'staff',
      actorRole: actor.role,
      action: 'review.moderated',
      targetType: 'review',
      targetId: review.id,
      outcome: 'success',
      reason: input.reason ?? undefined,
      correlationId: correlation,
      detail: { previousContentUnchanged: true, status: review.status },
    });
    return { data: review };
  });
}

export function OPTIONS(request: Request) {
  return reviewOptions(request);
}
