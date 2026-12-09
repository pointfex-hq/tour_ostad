// RH-26: Activity log feed API for admin monitoring (FR-TSK-005).
// GET /api/v1/admin/activity?actorId=&action=&targetType=&targetId=
//   &outcome=&from=&to=&limit=&offset=
// Filterable, paginated view over the immutable audit log (RH-10).
//
// Authorization note: full RBAC middleware is RH-08 (blocked on the
// RH-05→RH-06 auth chain). Interim rule: the caller must present
// `x-actor-role: admin`; anything else gets 403 + an audit event and zero
// record data. RH-08 replaces this stub without changing the response shape.
import { z } from 'zod';
import { listAudit, recordAudit } from '@/lib/server/audit';
import { ApiError, correlationId, fail, ok } from '@/lib/server/api-envelope';
import { applyCors, handlePreflight } from '@/lib/server/cors';
import { applyRateLimitHeaders, enforceRateLimit } from '@/lib/server/rate-limit';

export const runtime = 'nodejs';
export const dynamic = 'force-dynamic';

const querySchema = z.object({
  actorId: z.string().max(128).optional(),
  action: z.string().max(128).optional(),
  targetType: z.string().max(64).optional(),
  targetId: z.string().max(128).optional(),
  outcome: z.enum(['success', 'failure']).optional(),
  from: z.string().datetime({ offset: true }).optional(),
  to: z.string().datetime({ offset: true }).optional(),
  limit: z.coerce.number().int().min(1).max(100).default(25),
  offset: z.coerce.number().int().min(0).default(0),
});

export async function GET(request: Request) {
  const preflight = handlePreflight(request);
  if (preflight) return preflight;
  const correlation = correlationId(request);
  try {
    const limit = enforceRateLimit(request, 'admin-activity', 120);
    const role = request.headers.get('x-actor-role');
    const actorId = request.headers.get('x-actor-id') ?? undefined;
    if (role !== 'admin') {
      recordAudit({
        actorId,
        actorType: 'staff',
        actorRole: role ?? undefined,
        action: 'audit.feed.denied',
        targetType: 'audit',
        targetId: 'feed',
        outcome: 'failure',
        reason: 'Admin role required (interim check until RH-08).',
        correlationId: correlation,
      });
      throw new ApiError('FORBIDDEN', 'You do not have access to the activity feed.');
    }
    const url = new URL(request.url);
    const parsed = querySchema.safeParse(Object.fromEntries(url.searchParams));
    if (!parsed.success) {
      const fields: Record<string, string> = {};
      for (const issue of parsed.error.issues) {
        fields[String(issue.path.join('.')) || 'query'] = issue.message;
      }
      throw new ApiError('VALIDATION_ERROR', 'Invalid feed filters.', fields);
    }
    const { events, total } = listAudit(parsed.data);
    recordAudit({
      actorId,
      actorType: 'staff',
      actorRole: 'admin',
      action: 'audit.feed.viewed',
      targetType: 'audit',
      targetId: 'feed',
      outcome: 'success',
      correlationId: correlation,
      detail: { filters: parsed.data },
    });
    const response = ok(
      { events, total, limit: parsed.data.limit, offset: parsed.data.offset },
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
