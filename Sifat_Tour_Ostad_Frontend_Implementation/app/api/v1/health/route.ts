// RH-01: Liveness/health route for the single Next.js full-stack codebase
// (SRS 2.5). Load balancers, staging checks (OT-04) and smoke tests use it
// to prove the API layer runs; it never exposes secrets or record data.
// RH-03: served through the shared envelope with rate-limit + CORS handling.
import { applyCors, handlePreflight } from '@/lib/server/cors';
import { correlationId, fail, ok } from '@/lib/server/api-envelope';
import { getEnv } from '@/lib/server/env';
import {
  applyRateLimitHeaders,
  enforceRateLimit,
} from '@/lib/server/rate-limit';

export const runtime = 'nodejs';
export const dynamic = 'force-dynamic';

export async function GET(request: Request) {
  const preflight = handlePreflight(request);
  if (preflight) return preflight;
  const correlation = correlationId(request);
  try {
    const limit = enforceRateLimit(request, 'health', 120);
    const env = getEnv();
    const response = ok(
      {
        status: 'ok',
        service: env.appName,
        version: env.appVersion,
        env: env.nodeEnv,
        mongodb: env.mongodbUri ? 'configured' : 'not-configured',
        time: new Date().toISOString(),
      },
      { correlationId: correlation },
    );
    applyRateLimitHeaders(response, limit);
    applyCors(request, response);
    return response;
  } catch (error) {
    return fail(error, correlation);
  }
}

export async function OPTIONS(request: Request) {
  return handlePreflight(request) ?? new Response(null, { status: 204 });
}
