import type { Db } from 'mongodb';
import { getDatabase } from '@/lib/db/get-database';
import { requireAdminActor, type AdminActor } from '@/lib/server/admin-actor';
import { recordAudit } from '@/lib/server/audit';
import { ApiError, correlationId, fail, ok } from '@/lib/server/api-envelope';
import { applyCors, handlePreflight } from '@/lib/server/cors';
import { applyRateLimitHeaders, enforceRateLimit } from '@/lib/server/rate-limit';

export type AdminPackageRouteResult = {
  data: unknown;
  meta?: Record<string, unknown>;
};

export async function runAdminPackageRoute(
  request: Request,
  rateLimitKey: string,
  handler: (context: { db: Db; actor: AdminActor; correlation: string }) => Promise<AdminPackageRouteResult>,
): Promise<Response> {
  const preflight = handlePreflight(request);
  if (preflight) return preflight;
  const correlation = correlationId(request);
  try {
    const limit = enforceRateLimit(request, rateLimitKey, 120);
    const actor = await requireAdminActor(request);
    const db = await getDatabase();
    const result = await handler({ db, actor, correlation });
    const response = ok(result.data, { correlationId: correlation, ...result.meta });
    applyRateLimitHeaders(response, limit);
    applyCors(request, response);
    return response;
  } catch (error) {
    if (error instanceof ApiError && (error.status === 401 || error.status === 403)) {
      recordAudit({
        actorId: request.headers.get('x-actor-id') ?? undefined,
        actorType: 'staff',
        actorRole: request.headers.get('x-actor-role') ?? undefined,
        action: 'package.access.denied',
        targetType: 'package',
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

export function adminPackageOptions(request: Request): Response {
  return handlePreflight(request) ?? new Response(null, { status: 204 });
}
