import { ApiError } from '@/lib/server/api-envelope';
import { adminCustomerOptions, runAdminCustomerRoute } from '@/lib/customers/admin-customer-route';
import { getCustomerDetail } from '@/lib/customers/customer-repository';
import { customerBookingQuerySchema } from '@/lib/customers/customer-validation';

export const runtime = 'nodejs';
export const dynamic = 'force-dynamic';

export async function GET(
  request: Request,
  context: RouteContext<'/api/v1/admin/customers/[customerId]'>,
) {
  return runAdminCustomerRoute(request, 'detail', async ({ db }) => {
    const { customerId } = await context.params;
    const parsed = customerBookingQuerySchema.safeParse(Object.fromEntries(new URL(request.url).searchParams));
    if (!parsed.success) {
      throw new ApiError(
        'VALIDATION_ERROR',
        'Invalid booking-history filters.',
        Object.fromEntries(parsed.error.issues.map(issue => [issue.path.join('.') || 'query', issue.message])),
      );
    }
    return { data: await getCustomerDetail(db, customerId, parsed.data) };
  });
}

export function OPTIONS(request: Request) {
  return adminCustomerOptions(request);
}
