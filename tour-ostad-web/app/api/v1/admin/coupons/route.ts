import { adminCouponOptions, runAdminCouponRoute } from '@/lib/coupons/admin-coupon-route';
import { createCoupon, listCoupons } from '@/lib/coupons/coupon-repository';
import { couponCreateSchema, couponListQuerySchema } from '@/lib/coupons/coupon-validation';
import { recordAudit } from '@/lib/server/audit';
import { ApiError } from '@/lib/server/api-envelope';
import { parseJsonBody } from '@/lib/server/validate';

export const runtime = 'nodejs';
export const dynamic = 'force-dynamic';

export async function GET(request: Request) {
  return runAdminCouponRoute(request, 'admin-coupons-list', async ({ db }) => {
    const parsed = couponListQuerySchema.safeParse(Object.fromEntries(new URL(request.url).searchParams));
    if (!parsed.success) {
      throw new ApiError('VALIDATION_ERROR', 'Invalid coupon filters.', Object.fromEntries(
        parsed.error.issues.map((issue) => [issue.path.join('.') || 'query', issue.message]),
      ));
    }
    const result = await listCoupons(db, parsed.data);
    return {
      data: result.coupons,
      meta: {
        page: result.page,
        pageSize: result.pageSize,
        total: result.total,
        totalPages: result.totalPages,
      },
    };
  });
}

export async function POST(request: Request) {
  return runAdminCouponRoute(request, 'admin-coupons-create', async ({ db, actor, correlation }) => {
    const input = await parseJsonBody(request, couponCreateSchema);
    const coupon = await createCoupon(db, input);
    await recordAudit({
      actorId: actor.id,
      actorType: 'staff',
      actorRole: actor.role,
      action: 'coupon.created',
      targetType: 'coupon',
      targetId: coupon.id,
      outcome: 'success',
      correlationId: correlation,
      detail: { code: coupon.code, status: coupon.status },
    });
    return { data: coupon };
  });
}

export function OPTIONS(request: Request) { return adminCouponOptions(request); }
