import type { Db } from 'mongodb';
import { getDatabase } from '../db/get-database';
import { applyCors, handlePreflight } from './cors';
import { correlationId, fail, ok } from './api-envelope';
import { applyRateLimitHeaders, enforceRateLimit } from './rate-limit';

export async function runPublicReadRoute(
  request: Request,
  scope: string,
  handler: (db: Db) => Promise<unknown>,
  cacheControl = 'public, s-maxage=30, stale-while-revalidate=120',
): Promise<Response> {
  const preflight = handlePreflight(request);
  if (preflight) return preflight;
  const correlation = correlationId(request);
  try {
    const limit = enforceRateLimit(request, scope, 180);
    const response = ok(await handler(await getDatabase()), { correlationId: correlation });
    response.headers.set('Cache-Control', cacheControl);
    applyRateLimitHeaders(response, limit);
    applyCors(request, response);
    return response;
  } catch (error) {
    const response = fail(error, correlation);
    applyCors(request, response);
    return response;
  }
}

export function publicReadOptions(request: Request): Response {
  return handlePreflight(request) ?? new Response(null, { status: 204 });
}
