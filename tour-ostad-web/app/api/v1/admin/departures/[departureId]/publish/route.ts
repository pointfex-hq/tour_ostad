import { publishDeparture } from '@/lib/departures/departure-repository';
import { adminPackageOptions, runAdminPackageRoute } from '@/lib/packages/admin-package-route';
import { recordAudit } from '@/lib/server/audit';

export const runtime = 'nodejs';
export const dynamic = 'force-dynamic';

type Context = { params: Promise<{ departureId: string }> };

export async function POST(request: Request, context: Context) {
  return runAdminPackageRoute(request, 'admin-departure-publish', async ({ db, actor, correlation }) => {
    const { departureId } = await context.params;
    const published = await publishDeparture(db, departureId);
    await recordAudit({
      actorId: actor.id,
      actorType: 'staff',
      actorRole: actor.role,
      action: 'departure.published',
      targetType: 'departure',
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
