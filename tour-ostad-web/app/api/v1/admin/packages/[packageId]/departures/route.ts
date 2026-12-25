import { createDeparture } from '@/lib/departures/departure-repository';
import { departureCreateSchema } from '@/lib/departures/departure-validation';
import { adminPackageOptions, runAdminPackageRoute } from '@/lib/packages/admin-package-route';
import { recordAudit } from '@/lib/server/audit';
import { parseJsonBody } from '@/lib/server/validate';

export const runtime = 'nodejs';
export const dynamic = 'force-dynamic';

type Context = { params: Promise<{ packageId: string }> };

export async function POST(request: Request, context: Context) {
  return runAdminPackageRoute(request, 'admin-departure-create', async ({ db, actor, correlation }) => {
    const { packageId } = await context.params;
    const input = await parseJsonBody(request, departureCreateSchema);
    const created = await createDeparture(db, packageId, input);
    await recordAudit({
      actorId: actor.id,
      actorType: 'staff',
      actorRole: actor.role,
      action: 'departure.created',
      targetType: 'departure',
      targetId: created.id,
      outcome: 'success',
      correlationId: correlation,
      detail: { packageId, startDate: created.startDate, capacity: created.capacity },
    });
    return { data: created };
  });
}

export function OPTIONS(request: Request) {
  return adminPackageOptions(request);
}
