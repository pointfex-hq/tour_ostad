import { getPublicDepartureAvailability } from '@/lib/catalog/package-detail-repository';
import { publicReadOptions, runPublicReadRoute } from '@/lib/server/public-read-route';

export const runtime = 'nodejs';
export const dynamic = 'force-dynamic';

type Context = { params: Promise<{ departureId: string }> };

export async function GET(request: Request, context: Context) {
  return runPublicReadRoute(
    request,
    'public-departure-availability',
    async (db) => {
      const { departureId } = await context.params;
      return getPublicDepartureAvailability(db, departureId);
    },
    'private, no-store',
  );
}

export function OPTIONS(request: Request) {
  return publicReadOptions(request);
}
