// RH-03: Shared API response envelope + error codes (SRS 6.2 IF-SW-007).
// Every v1 route returns this shape so both frontends handle errors once:
//   success: { data, meta: { correlationId } }
//   failure: { error: { code, message, fields?, correlationId } }
// Never include stack traces, secrets, or other users' data in `message`.
import { randomUUID } from 'node:crypto';

export type ApiErrorCode =
  | 'VALIDATION_ERROR' // 400/422 malformed body, params, failed business input
  | 'UNAUTHORIZED' // 401 missing/expired auth
  | 'FORBIDDEN' // 403 authenticated but not permitted (audited, no data)
  | 'NOT_FOUND' // 404 absent public resource
  | 'CONFLICT' // 409 state/uniqueness conflict (seat race, dup TrxID, coupon race)
  | 'RATE_LIMITED' // 429 threshold exceeded
  | 'SERVICE_ERROR'; // 5xx downstream/provider failure

const STATUS: Record<ApiErrorCode, number> = {
  VALIDATION_ERROR: 422,
  UNAUTHORIZED: 401,
  FORBIDDEN: 403,
  NOT_FOUND: 404,
  CONFLICT: 409,
  RATE_LIMITED: 429,
  SERVICE_ERROR: 503,
};

export class ApiError extends Error {
  readonly code: ApiErrorCode;
  readonly status: number;
  readonly fields?: Record<string, string>;

  constructor(code: ApiErrorCode, message: string, fields?: Record<string, string>, status?: number) {
    super(message);
    this.name = 'ApiError';
    this.code = code;
    this.status = status ?? STATUS[code];
    this.fields = fields;
  }
}

/** Build/forward the request correlation ID for logs and error payloads. */
export function correlationId(request: Request): string {
  return request.headers.get('x-correlation-id') ?? randomUUID();
}

export function ok<T>(data: T, meta?: Record<string, unknown>): Response {
  return Response.json({ data, meta: meta ?? {} }, { status: 200 });
}

export function fail(error: unknown, correlation: string): Response {
  if (error instanceof ApiError) {
    return Response.json(
      {
        error: {
          code: error.code,
          message: error.message,
          ...(error.fields ? { fields: error.fields } : {}),
          correlationId: correlation,
        },
      },
      { status: error.status },
    );
  }
  // Unknown failures stay opaque: log server-side, return SERVICE_ERROR.
  console.error(`[api:${correlation}]`, error);
  return Response.json(
    {
      error: {
        code: 'SERVICE_ERROR',
        message: 'Something went wrong. Please try again.',
        correlationId: correlation,
      },
    },
    { status: 503 },
  );
}

/** Wrap a route handler with envelope error mapping + correlation echo. */
export function withApi(
  handler: (request: Request, correlation: string) => Promise<Response>,
): (request: Request) => Promise<Response> {
  return async (request: Request) => {
    const correlation = correlationId(request);
    try {
      const response = await handler(request, correlation);
      response.headers.set('x-correlation-id', correlation);
      return response;
    } catch (error) {
      const response = fail(error, correlation);
      response.headers.set('x-correlation-id', correlation);
      return response;
    }
  };
}
