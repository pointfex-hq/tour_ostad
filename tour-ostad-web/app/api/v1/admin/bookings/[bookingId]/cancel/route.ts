import { adminBookingOptions, runAdminBookingRoute } from '@/lib/bookings/admin-booking-route';
import { transitionBookingByAdmin } from '@/lib/bookings/booking-state-repository';
import { requireIdempotencyKey } from '@/lib/bookings/seat-hold-validation';
import { scheduleQueuedEmailDelivery } from '@/lib/notifications/email-delivery-scheduler';
import { recordAudit } from '@/lib/server/audit';
import { ApiError } from '@/lib/server/api-envelope';
import { z } from 'zod';
import { parseJsonBody } from '@/lib/server/validate';

export const runtime = 'nodejs';
export const dynamic = 'force-dynamic';

type Context = { params: Promise<{ bookingId: string }> };

const cancelSchema = z.object({
  reason: z.string().trim().min(5).max(500),
}).strict();

export async function POST(request: Request, context: Context) {
  return runAdminBookingRoute(request, async ({ db, actor, correlation }) => {
    let idempotencyKey: string;
    try {
      idempotencyKey = requireIdempotencyKey(request);
    } catch {
      throw new ApiError('VALIDATION_ERROR', 'A valid Idempotency-Key header is required.');
    }
    const input = await parseJsonBody(request, cancelSchema);
    const { bookingId } = await context.params;
    const booking = await transitionBookingByAdmin(
      db,
      bookingId,
      'cancel',
      actor.id,
      idempotencyKey,
      input.reason,
    );
    await recordAudit({
      actorId: actor.id,
      actorType: 'staff',
      actorRole: actor.role,
      action: 'booking.cancelled',
      targetType: 'booking',
      targetId: booking.bookingId,
      outcome: 'success',
      reason: input.reason,
      correlationId: correlation,
      detail: {
        previousStatus: booking.previousStatus,
        newStatus: booking.status,
        replayed: booking.replayed,
      },
    });
    scheduleQueuedEmailDelivery(db);
    return booking;
  });
}

export function OPTIONS(request: Request) {
  return adminBookingOptions(request);
}
