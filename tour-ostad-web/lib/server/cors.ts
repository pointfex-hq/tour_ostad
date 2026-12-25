// RH-03: CORS helpers. Same-origin by default; cross-origin only for
// explicitly allowed origins (env ALLOWED_ORIGINS, comma-separated).
// Mirrors the Next.js Proxy CORS pattern so behavior matches if CORS
// later moves to proxy.ts (see docs, proxy#cors).

const SIMPLE_METHODS = 'GET, POST, PUT, PATCH, DELETE, OPTIONS';
const SIMPLE_HEADERS = 'Content-Type, Authorization, Idempotency-Key, X-Correlation-Id';

export function getAllowedOrigins(): string[] {
  const raw = process.env.ALLOWED_ORIGINS ?? '';
  const extra = raw
    .split(',')
    .map((s) => s.trim())
    .filter(Boolean);
  const base = process.env.APP_BASE_URL?.trim();
  return [...new Set([...extra, ...(base ? [base] : [])])];
}

export function isAllowedOrigin(origin: string | null): boolean {
  if (!origin) return false;
  return getAllowedOrigins().includes(origin);
}

/** Null when the request is not a preflight; otherwise the preflight response. */
export function handlePreflight(request: Request): Response | null {
  if (request.method !== 'OPTIONS') return null;
  const origin = request.headers.get('origin');
  const headers: Record<string, string> = {
    'Access-Control-Allow-Methods': SIMPLE_METHODS,
    'Access-Control-Allow-Headers': SIMPLE_HEADERS,
    'Access-Control-Max-Age': '86400',
  };
  if (origin && isAllowedOrigin(origin)) {
    headers['Access-Control-Allow-Origin'] = origin;
    headers['Vary'] = 'Origin';
  }
  return new Response(null, { status: 204, headers });
}

export function applyCors(request: Request, response: Response): void {
  const origin = request.headers.get('origin');
  if (origin && isAllowedOrigin(origin)) {
    response.headers.set('Access-Control-Allow-Origin', origin);
    response.headers.set('Vary', 'Origin');
  }
}
