import { recordAudit } from '@/lib/server/audit';
import { adminPackageOptions, runAdminPackageRoute } from '@/lib/packages/admin-package-route';
import { archivePackage } from '@/lib/packages/package-repository';

export const runtime = 'nodejs';
export const dynamic = 'force-dynamic';

type Context = { params: Promise<{ packageId: string }> };

export async function POST(request: Request, context: Context) {
  return runAdminPackageRoute(request, 'admin-package-archive', async ({ db, actor, correlation }) => {
    const { packageId } = await context.params;
    const archived = await archivePackage(db, packageId);
    await recordAudit({
      actorId: actor.id,
      actorType: 'staff',
      actorRole: actor.role,
      action: 'package.archived',
      targetType: 'package',
      targetId: archived.id,
      outcome: 'success',
      correlationId: correlation,
    });
    return { data: archived };
  });
}

export function OPTIONS(request: Request) {
  return adminPackageOptions(request);
}
