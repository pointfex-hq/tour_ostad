import { recordAudit } from '@/lib/server/audit';
import { ApiError } from '@/lib/server/api-envelope';
import { parseJsonBody } from '@/lib/server/validate';
import { adminPackageOptions, runAdminPackageRoute } from '@/lib/packages/admin-package-route';
import { createPackage, listAdminPackages } from '@/lib/packages/package-repository';
import { adminPackageListQuerySchema, packageCreateSchema } from '@/lib/packages/package-validation';

export const runtime = 'nodejs';
export const dynamic = 'force-dynamic';

export async function GET(request: Request) {
  return runAdminPackageRoute(request, 'admin-packages-list', async ({ db }) => {
    const parsed = adminPackageListQuerySchema.safeParse(
      Object.fromEntries(new URL(request.url).searchParams),
    );
    if (!parsed.success) {
      throw new ApiError(
        'VALIDATION_ERROR',
        'Invalid package filters.',
        Object.fromEntries(parsed.error.issues.map((issue) => [issue.path.join('.') || 'query', issue.message])),
      );
    }
    const result = await listAdminPackages(db, parsed.data);
    return {
      data: result.packages,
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
  return runAdminPackageRoute(request, 'admin-packages-create', async ({ db, actor, correlation }) => {
    const input = await parseJsonBody(request, packageCreateSchema);
    const created = await createPackage(db, input);
    await recordAudit({
      actorId: actor.id,
      actorType: 'staff',
      actorRole: actor.role,
      action: 'package.created',
      targetType: 'package',
      targetId: created.id,
      outcome: 'success',
      correlationId: correlation,
      detail: { slug: created.slug },
    });
    return { data: created };
  });
}

export function OPTIONS(request: Request) {
  return adminPackageOptions(request);
}
