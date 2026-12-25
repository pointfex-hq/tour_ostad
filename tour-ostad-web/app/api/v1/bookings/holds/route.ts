import { createSeatHold } from '@/lib/bookings/seat-hold-repository';
import { requireIdempotencyKey, seatHoldSchema } from '@/lib/bookings/seat-hold-validation';
import { getDatabase } from '@/lib/db/get-database';
import { recordAudit } from '@/lib/server/audit';
import { ApiError, correlationId, fail, ok } from '@/lib/server/api-envelope';
import { applyCors, handlePreflight } from '@/lib/server/cors';
import { enforceRateLimit } from '@/lib/server/rate-limit';
import { parseJsonBody } from '@/lib/server/validate';

export const runtime = 'nodejs';
export const dynamic = 'force-dynamic';

export async function POST(request: Request) {
  const correlation = correlationId(request);
  try {
    enforceRateLimit(request, 'booking-hold', 30);
    let key: string;
    try { key = requireIdempotencyKey(request); }
    catch { throw new ApiError('VALIDATION_ERROR', 'A valid Idempotency-Key header is required.', { idempotencyKey: 'Use 8-200 characters.' }); }
    const input = await parseJsonBody(request, seatHoldSchema);
    const result = await createSeatHold(await getDatabase(), input, key);
    await recordAudit({ actorType: 'guest', action: 'booking.hold.created', targetType: 'booking', targetId: result.bookingId, outcome: 'success', correlationId: correlation });
    const response = ok(result, { correlationId: correlation });
    response.headers.set('Cache-Control', 'private, no-store');
    applyCors(request, response);
    return response;
  } catch (error) {
    const response = fail(error, correlation); applyCors(request, response); return response;
  }
}

export function OPTIONS(request: Request) { return handlePreflight(request) ?? new Response(null, { status: 204 }); }
