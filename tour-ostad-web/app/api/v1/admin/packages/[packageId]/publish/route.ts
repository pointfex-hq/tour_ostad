import { recordAudit } from '@/lib/server/audit';
import { adminPackageOptions, runAdminPackageRoute } from '@/lib/packages/admin-package-route';
import { publishPackage } from '@/lib/packages/package-repository';

export const runtime = 'nodejs';
export const dynamic = 'force-dynamic';

type Context = { params: Promise<{ packageId: string }> };

export async function POST(request: Request, context: Context) {
  return runAdminPackageRoute(request, 'admin-package-publish', async ({ db, actor, correlation }) => {
    const { packageId } = await context.params;
    const published = await publishPackage(db, packageId);
    await recordAudit({
      actorId: actor.id,
      actorType: 'staff',
      actorRole: actor.role,
      action: 'package.published',
      targetType: 'package',
      targetId: published.id,
      outcome: 'success',
      correlationId: correlation,
    });
    return { data: published };
  });
}

export function OPTIONS(request: Request) {
  return adminPackageOptions(request);
}
