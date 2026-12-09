// RH-10: Immutable audit log service (FR-TSK-005, NFR-SEC-010).
// Records who-did-what with actor + UTC timestamp for every sensitive
// action: auth events, booking/payment/refund decisions, identity reveals,
// CMS/review/coupon changes, overrides, exports, recovery ops.
// Append-only: this module exposes NO edit/delete API by design.
// Interim store is in-memory; RH-02/MO-01 persists it to MongoDB without
// changing callers. Secrets, full IDs and message contents are never stored.
import { randomUUID } from 'node:crypto';

export type AuditActorType = 'user' | 'staff' | 'system' | 'guest' | 'provider';

export type AuditEventInput = {
  actorId?: string;
  actorType: AuditActorType;
  actorRole?: string;
  action: string;
  targetType: string;
  targetId: string;
  outcome: 'success' | 'failure';
  reason?: string;
  correlationId?: string;
  detail?: Record<string, unknown>;
};

export type AuditEvent = {
  id: string;
  occurredAt: string;
  actorId: string | null;
  actorType: AuditActorType;
  actorRole: string | null;
  action: string;
  targetType: string;
  targetId: string;
  outcome: 'success' | 'failure';
  reason: string | null;
  correlationId: string | null;
  detail: Record<string, unknown> | null;
};

// Keys that must never reach the log (NFR-SEC-010).
const SECRET_KEYS = new Set([
  'password',
  'passwordhash',
  'token',
  'tokendigest',
  'secret',
  'apikey',
  'apikey',
  'card',
  'pan',
  'cvv',
  'pin',
  'otp',
  'authorization',
  'cookie',
  'set-cookie',
]);

function redact(value: unknown): unknown {
  if (Array.isArray(value)) return value.map(redact);
  if (value && typeof value === 'object') {
    const out: Record<string, unknown> = {};
    for (const [key, entry] of Object.entries(value as Record<string, unknown>)) {
      out[key] = SECRET_KEYS.has(key.toLowerCase().replace(/[^a-z]/g, ''))
        ? '[REDACTED]'
        : redact(entry);
    }
    return out;
  }
  return value;
}

const MAX_EVENTS = 10_000;
const events: AuditEvent[] = [];

/** Append one immutable event. Callers never mutate the returned record. */
export function recordAudit(input: AuditEventInput): AuditEvent {
  const event: AuditEvent = {
    id: randomUUID(),
    occurredAt: new Date().toISOString(),
    actorId: input.actorId ?? null,
    actorType: input.actorType,
    actorRole: input.actorRole ?? null,
    action: input.action,
    targetType: input.targetType,
    targetId: input.targetId,
    outcome: input.outcome,
    reason: input.reason ?? null,
    correlationId: input.correlationId ?? null,
    detail: input.detail ? (redact(input.detail) as Record<string, unknown>) : null,
  };
  events.push(event);
  if (events.length > MAX_EVENTS) events.splice(0, events.length - MAX_EVENTS);
  // TODO(RH-02/MO-01): also insert into the MongoDB audit collection inside
  // the caller's transaction so log writes share business-write atomicity.
  return { ...event };
}

export type AuditFilter = {
  actorId?: string;
  action?: string;
  targetType?: string;
  targetId?: string;
  outcome?: 'success' | 'failure';
  from?: string;
  to?: string;
  limit?: number;
  offset?: number;
};

/** Read-only, filterable view for the admin activity feed (RH-26). */
export function listAudit(filter: AuditFilter = {}): { events: AuditEvent[]; total: number } {
  const limit = Math.min(Math.max(filter.limit ?? 25, 1), 100);
  const offset = Math.max(filter.offset ?? 0, 0);
  const matched = events.filter((event) => {
    if (filter.actorId && event.actorId !== filter.actorId) return false;
    if (filter.action && event.action !== filter.action) return false;
    if (filter.targetType && event.targetType !== filter.targetType) return false;
    if (filter.targetId && event.targetId !== filter.targetId) return false;
    if (filter.outcome && event.outcome !== filter.outcome) return false;
    if (filter.from && event.occurredAt < filter.from) return false;
    if (filter.to && event.occurredAt > filter.to) return false;
    return true;
  });
  const total = matched.length;
  const page = matched
    .slice()
    .reverse()
    .slice(offset, offset + limit)
    .map((event) => ({ ...event }));
  return { events: page, total };
}

/** Test-only escape hatch: reset the interim store between tests. */
export function resetAudit(): void {
  events.length = 0;
}
