import { getBookingHoldState } from '@/lib/bookings/hold-expiry-service';
import { requireIdempotencyKey } from '@/lib/bookings/seat-hold-validation';
import { getDatabase } from '@/lib/db/get-database';
import { ApiError, correlationId, fail, ok } from '@/lib/server/api-envelope';
import { applyCors, handlePreflight } from '@/lib/server/cors';
import { enforceRateLimit } from '@/lib/server/rate-limit';

export const runtime = 'nodejs'; export const dynamic = 'force-dynamic';
type Context = { params: Promise<{ bookingId: string }> };

export async function GET(request: Request, context: Context) {
  const correlation = correlationId(request);
  try {
    enforceRateLimit(request, 'booking-hold-status', 120);
    let key: string;
    try { key = requireIdempotencyKey(request); }
    catch { throw new ApiError('VALIDATION_ERROR', 'A valid Idempotency-Key header is required.'); }
    const { bookingId } = await context.params;
    const response = ok(await getBookingHoldState(await getDatabase(), bookingId, key), { correlationId: correlation });
    response.headers.set('Cache-Control', 'private, no-store'); applyCors(request, response); return response;
  } catch (error) { const response = fail(error, correlation); applyCors(request, response); return response; }
}

export function OPTIONS(request: Request) { return handlePreflight(request) ?? new Response(null, { status: 204 }); }
