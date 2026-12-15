import { ApiError } from '@/lib/server/api-envelope';
import { adminCustomerOptions, runAdminCustomerRoute } from '@/lib/customers/admin-customer-route';
import { listCustomers } from '@/lib/customers/customer-repository';
import { customerListQuerySchema } from '@/lib/customers/customer-validation';

export const runtime = 'nodejs';
export const dynamic = 'force-dynamic';

export async function GET(request: Request) {
  return runAdminCustomerRoute(request, 'list', async ({ db }) => {
    const parsed = customerListQuerySchema.safeParse(Object.fromEntries(new URL(request.url).searchParams));
    if (!parsed.success) {
      throw new ApiError(
        'VALIDATION_ERROR',
        'Invalid customer filters.',
        Object.fromEntries(parsed.error.issues.map(issue => [issue.path.join('.') || 'query', issue.message])),
      );
    }
    const result = await listCustomers(db, parsed.data);
    return {
      data: result.customers,
      meta: {
        page: result.page,
        pageSize: result.pageSize,
        total: result.total,
        totalPages: result.totalPages,
      },
    };
  });
}

export function OPTIONS(request: Request) {
  return adminCustomerOptions(request);
}
