import { adminCouponOptions, runAdminCouponRoute } from '@/lib/coupons/admin-coupon-route';
import { updateCoupon } from '@/lib/coupons/coupon-repository';
import { couponUpdateSchema } from '@/lib/coupons/coupon-validation';
import { recordAudit } from '@/lib/server/audit';
import { parseJsonBody } from '@/lib/server/validate';

export const runtime = 'nodejs';
export const dynamic = 'force-dynamic';
type Context = { params: Promise<{ couponId: string }> };

export async function PATCH(request: Request, context: Context) {
  return runAdminCouponRoute(request, 'admin-coupons-update', async ({ db, actor, correlation }) => {
    const input = await parseJsonBody(request, couponUpdateSchema);
    const { couponId } = await context.params;
    const coupon = await updateCoupon(db, couponId, input);
    await recordAudit({
      actorId: actor.id,
      actorType: 'staff',
      actorRole: actor.role,
      action: 'coupon.updated',
      targetType: 'coupon',
      targetId: coupon.id,
      outcome: 'success',
      correlationId: correlation,
      detail: { fields: Object.keys(input), status: coupon.status },
    });
    return { data: coupon };
  });
}

export function OPTIONS(request: Request) { return adminCouponOptions(request); }
