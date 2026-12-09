// RH-03: Fixed-window rate limiter for login, inquiry, guest lookup,
// booking, upload and provider endpoints (NFR-SEC-005).
//
// Interim implementation: in-memory per instance. Before horizontal scaling
// (NFR-SCL-003) replace the Map with the shared session/queue store so
// limits hold across instances. Headers follow the RateLimit draft style.
import { ApiError } from './api-envelope';

type Bucket = { count: number; resetAt: number };

const buckets = new Map<string, Bucket>();

export type RateLimitResult = {
  allowed: boolean;
  limit: number;
  remaining: number;
  resetAt: number;
};

export function checkRateLimit(
  key: string,
  limit = 100,
  windowMs = 60_000,
  now = Date.now(),
): RateLimitResult {
  const current = buckets.get(key);
  if (!current || current.resetAt <= now) {
    const resetAt = now + windowMs;
    buckets.set(key, { count: 1, resetAt });
    return { allowed: true, limit, remaining: limit - 1, resetAt };
  }
  if (current.count >= limit) {
    return { allowed: false, limit, remaining: 0, resetAt: current.resetAt };
  }
  current.count += 1;
  return { allowed: true, limit, remaining: limit - current.count, resetAt: current.resetAt };
}

/** Client identity for limiting: explicit key wins, else caller IP. */
export function rateLimitKey(request: Request, scope: string, explicit?: string): string {
  const ip =
    request.headers.get('x-forwarded-for')?.split(',')[0]?.trim() ?? 'unknown';
  return `rl:${scope}:${explicit ?? ip}`;
}

export function applyRateLimitHeaders(
  response: Response,
  result: RateLimitResult,
): void {
  response.headers.set('X-RateLimit-Limit', String(result.limit));
  response.headers.set('X-RateLimit-Remaining', String(result.remaining));
  response.headers.set('X-RateLimit-Reset', String(Math.ceil(result.resetAt / 1000)));
}

export function enforceRateLimit(
  request: Request,
  scope: string,
  limit = 100,
  windowMs = 60_000,
  explicit?: string,
): RateLimitResult {
  const result = checkRateLimit(rateLimitKey(request, scope, explicit), limit, windowMs);
  if (!result.allowed) {
    throw new ApiError(
      'RATE_LIMITED',
      'Too many requests. Please wait and try again.',
      undefined,
      429,
    );
  }
  return result;
}

/** Test-only escape hatch. */
export function resetRateLimits(): void {
  buckets.clear();
}
