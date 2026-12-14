import { listAdminDepartures } from '@/lib/departures/departure-repository';
import { departureListQuerySchema } from '@/lib/departures/departure-validation';
import { adminPackageOptions, runAdminPackageRoute } from '@/lib/packages/admin-package-route';
import { ApiError } from '@/lib/server/api-envelope';

export const runtime = 'nodejs';
export const dynamic = 'force-dynamic';

export async function GET(request: Request) {
  return runAdminPackageRoute(request, 'admin-departures-list', async ({ db }) => {
    const parsed = departureListQuerySchema.safeParse(Object.fromEntries(new URL(request.url).searchParams));
    if (!parsed.success) {
      throw new ApiError(
        'VALIDATION_ERROR',
        'Invalid departure filters.',
        Object.fromEntries(parsed.error.issues.map((issue) => [issue.path.join('.') || 'query', issue.message])),
      );
    }
    const result = await listAdminDepartures(db, parsed.data);
    return {
      data: result.departures,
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
  return adminPackageOptions(request);
}
