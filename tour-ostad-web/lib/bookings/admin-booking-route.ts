import type { Db } from 'mongodb';
import { getDatabase } from '../db/get-database';
import { requireAdminActor, type AdminActor } from '../server/admin-actor';
import { recordAudit } from '../server/audit';
import { ApiError, correlationId, fail, ok } from '../server/api-envelope';
import { applyCors, handlePreflight } from '../server/cors';
import { applyRateLimitHeaders, enforceRateLimit } from '../server/rate-limit';

export async function runAdminBookingRoute(
  request: Request,
  handler: (context: { db: Db; actor: AdminActor; correlation: string }) => Promise<unknown>,
): Promise<Response> {
  const correlation = correlationId(request);
  try {
    const limit = enforceRateLimit(request, 'admin-booking-transition', 120);
    const actor = await requireAdminActor(request);
    const data = await handler({ db: await getDatabase(), actor, correlation });
    const response = ok(data, { correlationId: correlation });
    applyRateLimitHeaders(response, limit);
    response.headers.set('Cache-Control', 'private, no-store');
    applyCors(request, response);
    return response;
  } catch (error) {
    if (error instanceof ApiError && (error.status === 401 || error.status === 403)) {
      recordAudit({
        actorId: request.headers.get('x-actor-id') ?? undefined,
        actorType: 'staff',
        actorRole: request.headers.get('x-actor-role') ?? undefined,
        action: 'booking.access.denied',
        targetType: 'booking',
        targetId: new URL(request.url).pathname,
        outcome: 'failure',
        reason: error.message,
        correlationId: correlation,
      });
    }
    const response = fail(error, correlation);
    applyCors(request, response);
    return response;
  }
}

export function adminBookingOptions(request: Request): Response {
  return handlePreflight(request) ?? new Response(null, { status: 204 });
}
