import { createItineraryDay, listItineraryDays } from '@/lib/itinerary/itinerary-repository';
import { itineraryDayCreateSchema } from '@/lib/itinerary/itinerary-validation';
import { adminPackageOptions, runAdminPackageRoute } from '@/lib/packages/admin-package-route';
import { recordAudit } from '@/lib/server/audit';
import { parseJsonBody } from '@/lib/server/validate';

export const runtime = 'nodejs';
export const dynamic = 'force-dynamic';

type Context = { params: Promise<{ packageId: string }> };

export async function GET(request: Request, context: Context) {
  return runAdminPackageRoute(request, 'admin-itinerary-list', async ({ db }) => {
    const { packageId } = await context.params;
    return { data: await listItineraryDays(db, packageId) };
  });
}

export async function POST(request: Request, context: Context) {
  return runAdminPackageRoute(request, 'admin-itinerary-create', async ({ db, actor, correlation }) => {
    const { packageId } = await context.params;
    const input = await parseJsonBody(request, itineraryDayCreateSchema);
    const created = await createItineraryDay(db, packageId, input);
    await recordAudit({
      actorId: actor.id,
      actorType: 'staff',
      actorRole: actor.role,
      action: 'itinerary.created',
      targetType: 'itineraryDay',
      targetId: created.id,
      outcome: 'success',
      correlationId: correlation,
      detail: { packageId, dayNumber: created.dayNumber },
    });
    return { data: created };
  });
}

export function OPTIONS(request: Request) {
  return adminPackageOptions(request);
}
