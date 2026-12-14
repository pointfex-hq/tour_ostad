import type { Db } from 'mongodb';
import { getDatabase } from '../db/get-database';
import { requireAdminActor, type AdminActor } from '../server/admin-actor';
import { recordAudit } from '../server/audit';
import { ApiError, correlationId, fail, ok } from '../server/api-envelope';
import { applyCors, handlePreflight } from '../server/cors';
import { requireCustomerActor, type CustomerActor } from '../server/customer-actor';
import { applyRateLimitHeaders, enforceRateLimit } from '../server/rate-limit';

type ReviewRouteResult = { data: unknown; meta?: Record<string, unknown> };

async function runProtectedReviewRoute<TActor extends AdminActor | CustomerActor>(
  request: Request,
  scope: string,
  actorResolver: (request: Request) => TActor,
  handler: (context: { db: Db; actor: TActor; correlation: string }) => Promise<ReviewRouteResult>,
): Promise<Response> {
  const correlation = correlationId(request);
  try {
    const rateLimit = enforceRateLimit(request, scope, 60);
    const actor = actorResolver(request);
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
        actorType: request.headers.get('x-actor-role')?.toLowerCase() === 'admin' ? 'staff' : 'user',
        actorRole: request.headers.get('x-actor-role') ?? undefined,
        action: 'review.access.denied',
        targetType: 'review',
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

export function runCustomerReviewRoute(
  request: Request,
  scope: string,
  handler: (context: { db: Db; actor: CustomerActor; correlation: string }) => Promise<ReviewRouteResult>,
) {
  return runProtectedReviewRoute(request, scope, requireCustomerActor, handler);
}

export function runAdminReviewRoute(
  request: Request,
  scope: string,
  handler: (context: { db: Db; actor: AdminActor; correlation: string }) => Promise<ReviewRouteResult>,
) {
  return runProtectedReviewRoute(request, scope, requireAdminActor, handler);
}

export function reviewOptions(request: Request): Response {
  return handlePreflight(request) ?? new Response(null, { status: 204 });
}
