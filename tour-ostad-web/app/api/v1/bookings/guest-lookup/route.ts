import { lookupGuestBooking } from '@/lib/bookings/guest-lookup-repository';
import { requireGuestLookupSecret } from '@/lib/bookings/guest-lookup-token';
import { guestLookupSchema } from '@/lib/bookings/guest-lookup-validation';
import { getDatabase } from '@/lib/db/get-database';
import { recordAudit } from '@/lib/server/audit';
import { correlationId, fail, ok } from '@/lib/server/api-envelope';
import { applyCors, handlePreflight } from '@/lib/server/cors';
import { getEnv } from '@/lib/server/env';
import { applyRateLimitHeaders, enforceRateLimit } from '@/lib/server/rate-limit';
import { parseJsonBody } from '@/lib/server/validate';

export const runtime = 'nodejs';
export const dynamic = 'force-dynamic';

export async function POST(request: Request) {
  const correlation = correlationId(request);
  try {
    const limit = enforceRateLimit(request, 'guest-booking-lookup', 10, 15 * 60 * 1000);
    const input = await parseJsonBody(request, guestLookupSchema);
    const secret = requireGuestLookupSecret(getEnv().guestLookupTokenSecret);
    const result = await lookupGuestBooking(await getDatabase(), input, secret);
    await recordAudit({
      actorType: 'guest',
      action: 'booking.guest_lookup',
      targetType: 'booking',
      targetId: result.booking.bookingId,
      outcome: 'success',
      correlationId: correlation,
    });
    const response = ok(result, { correlationId: correlation });
    response.headers.set('Cache-Control', 'private, no-store');
    applyRateLimitHeaders(response, limit);
    applyCors(request, response);
    return response;
  } catch (error) {
    const response = fail(error, correlation);
    response.headers.set('Cache-Control', 'private, no-store');
    applyCors(request, response);
    return response;
  }
}

export function OPTIONS(request: Request) {
  return handlePreflight(request) ?? new Response(null, { status: 204 });
}
