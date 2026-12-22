// RH-10: Immutable audit log service (FR-TSK-005, NFR-SEC-010).
// Records who-did-what with actor + UTC timestamp for every sensitive
// action: auth events, booking/payment/refund decisions, identity reveals,
// CMS/review/coupon changes, overrides, exports, recovery ops.
// Append-only: this module exposes NO edit/delete API by design.
import { ObjectId, type Db, type ClientSession, type Document } from 'mongodb';
import { getDatabase } from '../db/get-database';
import { COLLECTIONS } from '../db/collection-names';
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

export async function recordAudit(input: AuditEventInput, context?: { db: Db; session?: ClientSession }) {
  const db = context?.db ?? await getDatabase();
  await db.collection(COLLECTIONS.auditEvents).insertOne({
    actorId: input.actorId && ObjectId.isValid(input.actorId) ? new ObjectId(input.actorId) : null,
    actorType: input.actorType, actorRole: input.actorRole ?? null,
    action: input.action, targetType: input.targetType, targetId: input.targetId,
    outcome: input.outcome === 'success' ? 'Success' : 'Failed', reason: input.reason ?? null,
    createdAt: new Date(), correlationId: input.correlationId || randomUUID(),
    metadata: redact(input.detail ?? null),
  }, { session: context?.session });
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
export async function listAudit(filter: AuditFilter = {}) {
  const db = await getDatabase();
  const collection = db.collection(COLLECTIONS.auditEvents);
  const query: Document = {};
  for (const key of ['action', 'targetType', 'targetId'] as const) {
    if (filter[key]) query[key] = filter[key];
  }
  if (filter.actorId) {
    if (!ObjectId.isValid(filter.actorId)) return { events: [], total: 0 };
    query.actorId = new ObjectId(filter.actorId);
  }
  if (filter.outcome) query.outcome = filter.outcome === 'success' ? 'Success' : { $in: ['Failed', 'Denied'] };
  if (filter.from || filter.to) query.createdAt = {
    ...(filter.from && { $gte: new Date(filter.from) }), ...(filter.to && { $lte: new Date(filter.to) }),
  };
  const [rows, total] = await Promise.all([
    collection.find(query).sort({ createdAt: -1, _id: -1 }).skip(filter.offset ?? 0)
      .limit(Math.max(1, Math.min(filter.limit ?? 25, 100))).toArray(),
    collection.countDocuments(query),
  ]);
  const events: AuditEvent[] = rows.map(row => ({
    id: row._id.toHexString(), actorId: row.actorId?.toHexString() ?? null, actorRole: row.actorRole ?? null,
    actorType: row.actorType ?? 'system', action: row.action, targetType: row.targetType, targetId: row.targetId,
    occurredAt: row.createdAt.toISOString(), outcome: row.outcome === 'Success' ? 'success' : 'failure',
    reason: row.reason ?? null, correlationId: row.correlationId, detail: row.metadata ?? null,
  }));
  return { events, total };
}
