import { recordAudit } from '@/lib/server/audit';
import { adminPackageOptions, runAdminPackageRoute } from '@/lib/packages/admin-package-route';
import { restorePackage } from '@/lib/packages/package-repository';

export const runtime = 'nodejs';
export const dynamic = 'force-dynamic';

type Context = { params: Promise<{ packageId: string }> };

export async function POST(request: Request, context: Context) {
  return runAdminPackageRoute(request, 'admin-package-restore', async ({ db, actor, correlation }) => {
    const { packageId } = await context.params;
    const restored = await restorePackage(db, packageId);
    await recordAudit({
      actorId: actor.id,
      actorType: 'staff',
      actorRole: actor.role,
      action: 'package.restored',
      targetType: 'package',
      targetId: restored.id,
      outcome: 'success',
      correlationId: correlation,
      detail: { status: restored.status },
    });
    return { data: restored };
  });
}

export function OPTIONS(request: Request) {
  return adminPackageOptions(request);
}
