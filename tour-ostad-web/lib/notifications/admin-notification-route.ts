import type { Db } from 'mongodb';
import { getDatabase } from '../db/get-database';
import { requireAdminActor, type AdminActor } from '../server/admin-actor';
import { recordAudit } from '../server/audit';
import { ApiError, correlationId, fail, ok } from '../server/api-envelope';
import { applyCors, handlePreflight } from '../server/cors';
import { applyRateLimitHeaders, enforceRateLimit } from '../server/rate-limit';

type AdminNotificationResult = { data: unknown; meta?: Record<string, unknown> };

export async function runAdminNotificationRoute(
  request: Request,
  scope: string,
  handler: (context: { db: Db; actor: AdminActor; correlation: string }) => Promise<AdminNotificationResult>,
): Promise<Response> {
  const correlation = correlationId(request);
  try {
    const rateLimit = enforceRateLimit(request, scope, 120);
    const actor = await requireAdminActor(request);
    const result = await handler({ db: await getDatabase(), actor, correlation });
    const response = ok(result.data, { correlationId: correlation, ...result.meta });
    response.headers.set('Cache-Control', 'private, no-store');
    applyRateLimitHeaders(response, rateLimit);
    applyCors(request, response);
    return response;
  } catch (error) {
    if (error instanceof ApiError && (error.status === 401 || error.status === 403)) {
      recordAudit({
        actorId: request.headers.get('x-actor-id') ?? undefined,
        actorType: 'staff',
        actorRole: request.headers.get('x-actor-role') ?? undefined,
        action: 'notification.admin.access.denied',
        targetType: 'notification',
        targetId: new URL(request.url).pathname,
        outcome: 'failure',
        reason: error.message,
        correlationId: correlation,
      });
    }
    const response = fail(error, correlation);
    response.headers.set('Cache-Control', 'private, no-store');
    applyCors(request, response);
    return response;
  }
}

export function adminNotificationOptions(request: Request): Response {
  return handlePreflight(request) ?? new Response(null, { status: 204 });
}
