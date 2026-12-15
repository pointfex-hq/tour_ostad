import type { Db } from 'mongodb';
import { getDatabase } from '../db/get-database';
import { requireAdminActor, type AdminActor } from './admin-actor';
import { recordAudit } from './audit';
import { ApiError, correlationId, fail, ok } from './api-envelope';
import { applyCors, handlePreflight } from './cors';
import { applyRateLimitHeaders, enforceRateLimit } from './rate-limit';

type AdminDataResult = { data: unknown; meta?: Record<string, unknown> };

export async function runAdminDataRoute(
  request: Request,
  scope: string,
  handler: (context: { db: Db; actor: AdminActor; correlation: string }) => Promise<AdminDataResult>,
): Promise<Response> {
  const correlation = correlationId(request);
  try {
    const limit = enforceRateLimit(request, scope, 120);
    const actor = await requireAdminActor(request);
    const result = await handler({ db: await getDatabase(), actor, correlation });
    const response = ok(result.data, { correlationId: correlation, ...result.meta });
    response.headers.set('Cache-Control', 'private, no-store');
    applyRateLimitHeaders(response, limit);
    applyCors(request, response);
    return response;
  } catch (error) {
    if (error instanceof ApiError && (error.status === 401 || error.status === 403)) {
      try {
        await recordAudit({
          actorType: 'staff',
          actorRole: 'admin',
          action: `${scope}.access.denied`,
          targetType: 'admin-route',
          targetId: new URL(request.url).pathname,
          outcome: 'failure',
          reason: error.message,
          correlationId: correlation,
        });
      } catch {
        console.error(`[${scope}] failed to record access-denied audit event.`);
      }
    }
    const response = fail(error, correlation);
    response.headers.set('Cache-Control', 'private, no-store');
    applyCors(request, response);
    return response;
  }
}

export function adminDataOptions(request: Request) {
  return handlePreflight(request) ?? new Response(null, { status: 204 });
}
