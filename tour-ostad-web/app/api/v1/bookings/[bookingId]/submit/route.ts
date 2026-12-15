import { submitBooking } from '@/lib/bookings/booking-submit-repository';
import { bookingSubmitSchema } from '@/lib/bookings/booking-submit-validation';
import { requireIdempotencyKey } from '@/lib/bookings/seat-hold-validation';
import { getDatabase } from '@/lib/db/get-database';
import { queueBookingSubmittedNotifications } from '@/lib/notifications/notification-triggers';
import { scheduleQueuedEmailDelivery } from '@/lib/notifications/email-delivery-scheduler';
import { recordAudit } from '@/lib/server/audit';
import { ApiError, correlationId, fail, ok } from '@/lib/server/api-envelope';
import { applyCors, handlePreflight } from '@/lib/server/cors';
import { enforceRateLimit } from '@/lib/server/rate-limit';
import { parseJsonBody } from '@/lib/server/validate';

export const runtime = 'nodejs'; export const dynamic = 'force-dynamic';
type Context = { params: Promise<{ bookingId: string }> };

export async function POST(request: Request, context: Context) {
  const correlation = correlationId(request);
  try {
    enforceRateLimit(request, 'booking-submit', 30);
    let key: string;
    try { key = requireIdempotencyKey(request); }
    catch { throw new ApiError('VALIDATION_ERROR', 'A valid Idempotency-Key header is required.'); }
    const input = await parseJsonBody(request, bookingSubmitSchema);
    const { bookingId } = await context.params;
    const db = await getDatabase();
    const submitted = await submitBooking(db, bookingId, key, input);
    await recordAudit({ actorType: 'guest', action: 'booking.submitted', targetType: 'booking', targetId: submitted.bookingId, outcome: 'success', correlationId: correlation });
    await queueBookingSubmittedNotifications(db, submitted.bookingId);
    scheduleQueuedEmailDelivery(db);
    const response = ok(submitted, { correlationId: correlation });
    response.headers.set('Cache-Control', 'private, no-store'); applyCors(request, response); return response;
  } catch (error) { const response = fail(error, correlation); applyCors(request, response); return response; }
}

export function OPTIONS(request: Request) { return handlePreflight(request) ?? new Response(null, { status: 204 }); }
