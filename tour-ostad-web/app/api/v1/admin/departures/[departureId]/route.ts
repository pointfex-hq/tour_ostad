import { getAdminDeparture, updateDeparture } from '@/lib/departures/departure-repository';
import { departureUpdateSchema } from '@/lib/departures/departure-validation';
import { adminPackageOptions, runAdminPackageRoute } from '@/lib/packages/admin-package-route';
import { recordAudit } from '@/lib/server/audit';
import { parseJsonBody } from '@/lib/server/validate';

export const runtime = 'nodejs';
export const dynamic = 'force-dynamic';

type Context = { params: Promise<{ departureId: string }> };

export async function GET(request: Request, context: Context) {
  return runAdminPackageRoute(request, 'admin-departure-read', async ({ db }) => {
    const { departureId } = await context.params;
    return { data: await getAdminDeparture(db, departureId) };
  });
}

export async function PATCH(request: Request, context: Context) {
  return runAdminPackageRoute(request, 'admin-departure-update', async ({ db, actor, correlation }) => {
    const { departureId } = await context.params;
    const input = await parseJsonBody(request, departureUpdateSchema);
    const updated = await updateDeparture(db, departureId, input);
    await recordAudit({
      actorId: actor.id,
      actorType: 'staff',
      actorRole: actor.role,
      action: 'departure.updated',
      targetType: 'departure',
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
