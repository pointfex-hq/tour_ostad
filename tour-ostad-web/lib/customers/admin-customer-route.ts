import type { Db } from 'mongodb';
import { getDatabase } from '../db/get-database';
import { requireAdminActor, type AdminActor } from '../server/admin-actor';
import { recordAudit } from '../server/audit';
import { ApiError, correlationId, fail, ok } from '../server/api-envelope';
import { applyCors, handlePreflight } from '../server/cors';
import { applyRateLimitHeaders, enforceRateLimit } from '../server/rate-limit';

export type AdminCustomerRouteResult = {
  data: unknown;
  meta?: Record<string, unknown>;
};

export async function runAdminCustomerRoute(
  request: Request,
  scope: string,
  handler: (context: { db: Db; actor: AdminActor; correlation: string }) => Promise<AdminCustomerRouteResult>,
): Promise<Response> {
  const preflight = handlePreflight(request);
  if (preflight) return preflight;
  const correlation = correlationId(request);
  try {
    const limit = enforceRateLimit(request, `admin-customers:${scope}`, 120);
    const actor = await requireAdminActor(request);
    const db = await getDatabase();
    const result = await handler({ db, actor, correlation });
    const response = ok(result.data, { correlationId: correlation, ...result.meta });
    response.headers.set('cache-control', 'no-store');
    applyRateLimitHeaders(response, limit);
    applyCors(request, response);
    return response;
  } catch (error) {
    if (error instanceof ApiError && (error.status === 401 || error.status === 403)) {
      await recordAudit({
        actorType: 'staff',
        action: 'customer.access.denied',
        targetType: 'customer',
        targetId: new URL(request.url).pathname,
        outcome: 'failure',
        reason: error.message,
        correlationId: correlation,
      });
    }
    const response = fail(error, correlation);
    response.headers.set('cache-control', 'no-store');
    applyCors(request, response);
    return response;
  }
}

export function adminCustomerOptions(request: Request): Response {
  return handlePreflight(request) ?? new Response(null, { status: 204 });
}
