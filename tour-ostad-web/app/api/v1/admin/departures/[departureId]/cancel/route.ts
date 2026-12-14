import { cancelDeparture } from '@/lib/departures/departure-repository';
import { departureCancelSchema } from '@/lib/departures/departure-validation';
import { adminPackageOptions, runAdminPackageRoute } from '@/lib/packages/admin-package-route';
import { recordAudit } from '@/lib/server/audit';
import { parseJsonBody } from '@/lib/server/validate';

export const runtime = 'nodejs';
export const dynamic = 'force-dynamic';

type Context = { params: Promise<{ departureId: string }> };

export async function POST(request: Request, context: Context) {
  return runAdminPackageRoute(request, 'admin-departure-cancel', async ({ db, actor, correlation }) => {
    const { departureId } = await context.params;
    const input = await parseJsonBody(request, departureCancelSchema);
    const cancelled = await cancelDeparture(db, departureId, input.reason);
    await recordAudit({
      actorId: actor.id,
      actorType: 'staff',
      actorRole: actor.role,
      action: 'departure.cancelled',
      targetType: 'departure',
      targetId: cancelled.id,
      outcome: 'success',
      reason: input.reason,
      correlationId: correlation,
    });
    return { data: cancelled };
  });
}

export function OPTIONS(request: Request) {
  return adminPackageOptions(request);
}
