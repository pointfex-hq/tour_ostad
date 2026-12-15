import { reorderItineraryDays } from '@/lib/itinerary/itinerary-repository';
import { itineraryReorderSchema } from '@/lib/itinerary/itinerary-validation';
import { adminPackageOptions, runAdminPackageRoute } from '@/lib/packages/admin-package-route';
import { recordAudit } from '@/lib/server/audit';
import { parseJsonBody } from '@/lib/server/validate';

export const runtime = 'nodejs';
export const dynamic = 'force-dynamic';

type Context = { params: Promise<{ packageId: string }> };

export async function PUT(request: Request, context: Context) {
  return runAdminPackageRoute(request, 'admin-itinerary-reorder', async ({ db, actor, correlation }) => {
    const { packageId } = await context.params;
    const input = await parseJsonBody(request, itineraryReorderSchema);
    const itinerary = await reorderItineraryDays(db, packageId, input.orderedDayIds);
    await recordAudit({
      actorId: actor.id,
      actorType: 'staff',
      actorRole: actor.role,
      action: 'itinerary.reordered',
      targetType: 'package',
      targetId: packageId,
      outcome: 'success',
      correlationId: correlation,
      detail: { orderedDayIds: input.orderedDayIds },
    });
    return { data: itinerary };
  });
}

export function OPTIONS(request: Request) {
  return adminPackageOptions(request);
}
