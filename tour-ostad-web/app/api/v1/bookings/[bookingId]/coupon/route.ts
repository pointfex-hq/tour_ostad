import { applyCouponToBooking } from '@/lib/coupons/coupon-repository';
import { couponApplySchema } from '@/lib/coupons/coupon-validation';
import { requireIdempotencyKey } from '@/lib/bookings/seat-hold-validation';
import { getDatabase } from '@/lib/db/get-database';
import { recordAudit } from '@/lib/server/audit';
import { ApiError, correlationId, fail, ok } from '@/lib/server/api-envelope';
import { applyCors, handlePreflight } from '@/lib/server/cors';
import { applyRateLimitHeaders, enforceRateLimit } from '@/lib/server/rate-limit';
import { parseJsonBody } from '@/lib/server/validate';

export const runtime = 'nodejs';
export const dynamic = 'force-dynamic';
type Context = { params: Promise<{ bookingId: string }> };

export async function POST(request: Request, context: Context) {
  const correlation = correlationId(request);
  try {
    const limit = enforceRateLimit(request, 'booking-coupon', 30);
    let idempotencyKey: string;
    try { idempotencyKey = requireIdempotencyKey(request); }
    catch { throw new ApiError('VALIDATION_ERROR', 'A valid Idempotency-Key header is required.'); }
    const input = await parseJsonBody(request, couponApplySchema);
    const { bookingId } = await context.params;
    const applied = await applyCouponToBooking(await getDatabase(), bookingId, idempotencyKey, input);
    await recordAudit({
      actorType: 'guest',
      action: 'booking.coupon_applied',
      targetType: 'booking',
      targetId: applied.bookingId,
      outcome: 'success',
      correlationId: correlation,
      detail: { couponId: applied.coupon.id, replayed: applied.replayed },
    });
    const response = ok(applied, { correlationId: correlation });
    response.headers.set('Cache-Control', 'private, no-store');
    applyRateLimitHeaders(response, limit);
    applyCors(request, response);
    return response;
  } catch (error) {
    const response = fail(error, correlation);
    response.headers.set('Cache-Control', 'private, no-store');
    applyCors(request, response);
    return response;
  }
}

export function OPTIONS(request: Request) {
  return handlePreflight(request) ?? new Response(null, { status: 204 });
}
