import { createReview } from '@/lib/reviews/review-repository';
import { reviewOptions, runCustomerReviewRoute } from '@/lib/reviews/review-route';
import { reviewCreateSchema } from '@/lib/reviews/review-validation';
import { recordAudit } from '@/lib/server/audit';
import { parseJsonBody } from '@/lib/server/validate';

export const runtime = 'nodejs';
export const dynamic = 'force-dynamic';

export async function POST(request: Request, context: RouteContext<'/api/v1/bookings/[bookingId]/review'>) {
  return runCustomerReviewRoute(request, 'customer-review-create', async ({ db, actor, correlation }) => {
    const { bookingId } = await context.params;
    const input = await parseJsonBody(request, reviewCreateSchema);
    const review = await createReview(db, bookingId, actor.id, input);
    recordAudit({
      actorId: actor.id.toHexString(),
      actorType: 'user',
      actorRole: actor.role,
      action: 'review.submitted',
      targetType: 'review',
      targetId: review.id,
      outcome: 'success',
      correlationId: correlation,
      detail: { bookingId, packageId: review.packageId, rating: review.rating, status: review.status },
    });
    return { data: review };
  });
}

export function OPTIONS(request: Request) {
  return reviewOptions(request);
}
