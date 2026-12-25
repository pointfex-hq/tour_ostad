import { deleteItineraryDay, updateItineraryDay } from '@/lib/itinerary/itinerary-repository';
import { itineraryDayUpdateSchema } from '@/lib/itinerary/itinerary-validation';
import { adminPackageOptions, runAdminPackageRoute } from '@/lib/packages/admin-package-route';
import { recordAudit } from '@/lib/server/audit';
import { parseJsonBody } from '@/lib/server/validate';

export const runtime = 'nodejs';
export const dynamic = 'force-dynamic';

type Context = { params: Promise<{ packageId: string; dayId: string }> };

export async function PATCH(request: Request, context: Context) {
  return runAdminPackageRoute(request, 'admin-itinerary-update', async ({ db, actor, correlation }) => {
    const { packageId, dayId } = await context.params;
    const input = await parseJsonBody(request, itineraryDayUpdateSchema);
    const updated = await updateItineraryDay(db, packageId, dayId, input);
    await recordAudit({
      actorId: actor.id,
      actorType: 'staff',
      actorRole: actor.role,
      action: 'itinerary.updated',
      targetType: 'itineraryDay',
      targetId: updated.id,
      outcome: 'success',
      correlationId: correlation,
      detail: { packageId, fields: Object.keys(input) },
    });
    return { data: updated };
  });
}

export async function DELETE(request: Request, context: Context) {
  return runAdminPackageRoute(request, 'admin-itinerary-delete', async ({ db, actor, correlation }) => {
    const { packageId, dayId } = await context.params;
    const itinerary = await deleteItineraryDay(db, packageId, dayId);
    await recordAudit({
      actorId: actor.id,
      actorType: 'staff',
      actorRole: actor.role,
      action: 'itinerary.deleted',
      targetType: 'itineraryDay',
      targetId: dayId,
      outcome: 'success',
      correlationId: correlation,
      detail: { packageId, remainingDays: itinerary.length },
    });
    return { data: itinerary };
  });
}

export function OPTIONS(request: Request) {
  return adminPackageOptions(request);
}
