import { adminBookingOptions, runAdminBookingRoute } from '@/lib/bookings/admin-booking-route';
import { transitionBookingByAdmin } from '@/lib/bookings/booking-state-repository';
import { bookingRejectionSchema } from '@/lib/bookings/booking-state-validation';
import { requireIdempotencyKey } from '@/lib/bookings/seat-hold-validation';
import { recordAudit } from '@/lib/server/audit';
import { ApiError } from '@/lib/server/api-envelope';
import { parseJsonBody } from '@/lib/server/validate';
import { queueBookingDecisionNotifications } from '@/lib/notifications/notification-triggers';
import { scheduleQueuedEmailDelivery } from '@/lib/notifications/email-delivery-scheduler';

export const runtime = 'nodejs';
export const dynamic = 'force-dynamic';
type Context = { params: Promise<{ bookingId: string }> };

export async function POST(request: Request, context: Context) {
  return runAdminBookingRoute(request, async ({ db, actor, correlation }) => {
    let idempotencyKey: string;
    try { idempotencyKey = requireIdempotencyKey(request); }
    catch { throw new ApiError('VALIDATION_ERROR', 'A valid Idempotency-Key header is required.'); }
    const input = await parseJsonBody(request, bookingRejectionSchema);
    const { bookingId } = await context.params;
    const booking = await transitionBookingByAdmin(
      db, bookingId, 'reject', actor.id, idempotencyKey, input.reason,
    );
    await recordAudit({
      actorId: actor.id,
      actorType: 'staff',
      actorRole: actor.role,
      action: 'booking.rejected',
      targetType: 'booking',
      targetId: booking.bookingId,
      outcome: 'success',
      reason: input.reason,
      correlationId: correlation,
      detail: { previousStatus: booking.previousStatus, newStatus: booking.status, replayed: booking.replayed },
    });
    await queueBookingDecisionNotifications(db, booking.bookingId, 'Rejected', input.reason);
    scheduleQueuedEmailDelivery(db);
    return booking;
  });
}

export function OPTIONS(request: Request) { return adminBookingOptions(request); }
