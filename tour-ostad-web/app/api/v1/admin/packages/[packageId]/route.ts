import { recordAudit } from '@/lib/server/audit';
import { parseJsonBody } from '@/lib/server/validate';
import { adminPackageOptions, runAdminPackageRoute } from '@/lib/packages/admin-package-route';
import { getAdminPackage, updatePackage } from '@/lib/packages/package-repository';
import { packageUpdateSchema } from '@/lib/packages/package-validation';

export const runtime = 'nodejs';
export const dynamic = 'force-dynamic';

type Context = { params: Promise<{ packageId: string }> };

export async function GET(request: Request, context: Context) {
  return runAdminPackageRoute(request, 'admin-package-read', async ({ db }) => {
    const { packageId } = await context.params;
    return { data: await getAdminPackage(db, packageId) };
  });
}

export async function PATCH(request: Request, context: Context) {
  return runAdminPackageRoute(request, 'admin-package-update', async ({ db, actor, correlation }) => {
    const { packageId } = await context.params;
    const input = await parseJsonBody(request, packageUpdateSchema);
    const updated = await updatePackage(db, packageId, input);
    await recordAudit({
      actorId: actor.id,
      actorType: 'staff',
      actorRole: actor.role,
      action: 'package.updated',
      targetType: 'package',
      targetId: updated.id,
      outcome: 'success',
      correlationId: correlation,
      detail: { fields: Object.keys(input) },
    });
    return { data: updated };
  });
}

export function OPTIONS(request: Request) {
  return adminPackageOptions(request);
}
