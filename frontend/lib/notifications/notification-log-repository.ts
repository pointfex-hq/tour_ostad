import { Long, ObjectId, type Db, type Document } from 'mongodb';
import { COLLECTIONS } from '../db/collection-names';
import { ApiError } from '../server/api-envelope';
import type { NotificationLogQuery } from './notification-log-validation';

export const NOTIFICATION_MAX_ATTEMPTS = 3;

export type NotificationLogDto = {
  id: string;
  recipient: string;
  eventId: string;
  subjectType: string;
  subjectId: string;
  templateKey: string;
  channel: 'InApp' | 'Email' | 'SMS' | 'WhatsApp';
  status: 'Queued' | 'Sending' | 'Sent' | 'Failed' | 'Read';
  attemptCount: number;
  maxAttempts: number;
  retryEligible: boolean;
  nextAttemptAt: string | null;
  sentAt: string | null;
  failureReason: string | null;
  errorCode: string | null;
  providerMessageId: string | null;
  createdAt: string;
  updatedAt: string;
};

function storedInteger(value: unknown): number {
  if (value instanceof Long) return value.toNumber();
  if (typeof value === 'number') return value;
  return 0;
}

function maskedRecipient(document: Document): string {
  const address = typeof document.recipientAddress === 'string' ? document.recipientAddress : '';
  if (document.channel !== 'Email' || !address.includes('@')) {
    return document.recipientUserId instanceof ObjectId ? document.recipientUserId.toHexString() : 'unknown';
  }
  const [local, domain] = address.split('@');
  return `${local.slice(0, 2)}***@${domain}`;
}

function dateValue(value: unknown): string | null {
  return value instanceof Date ? value.toISOString() : null;
}

function toDto(document: Document): NotificationLogDto {
  const attemptCount = storedInteger(document.attemptCount);
  return {
    id: (document._id as ObjectId).toHexString(),
    recipient: maskedRecipient(document),
    eventId: String(document.eventId),
    subjectType: String(document.subjectType),
    subjectId: String(document.subjectId),
    templateKey: String(document.templateKey),
    channel: document.channel as NotificationLogDto['channel'],
    status: document.status as NotificationLogDto['status'],
    attemptCount,
    maxAttempts: NOTIFICATION_MAX_ATTEMPTS,
    retryEligible: document.status === 'Failed' && attemptCount < NOTIFICATION_MAX_ATTEMPTS,
    nextAttemptAt: dateValue(document.nextAttemptAt),
    sentAt: dateValue(document.sentAt),
    failureReason: typeof document.failureReason === 'string' ? document.failureReason : null,
    errorCode: typeof document.errorCode === 'string' ? document.errorCode : null,
    providerMessageId: typeof document.providerMessageId === 'string' ? document.providerMessageId : null,
    createdAt: dateValue(document.createdAt) ?? new Date(0).toISOString(),
    updatedAt: dateValue(document.updatedAt) ?? new Date(0).toISOString(),
  };
}

function notificationId(value: string): ObjectId {
  if (!ObjectId.isValid(value)) throw new ApiError('NOT_FOUND', 'Notification not found.');
  return new ObjectId(value);
}

export async function listNotificationLogs(
  db: Db,
  filters: NotificationLogQuery,
): Promise<{ notifications: NotificationLogDto[]; page: number; pageSize: number; total: number; totalPages: number }> {
  const query: Document = {};
  if (filters.status) query.status = filters.status;
  if (filters.channel) query.channel = filters.channel;
  if (filters.templateKey) query.templateKey = filters.templateKey;
  if (filters.subjectType) query.subjectType = filters.subjectType;
  if (filters.from || filters.to) {
    query.createdAt = {
      ...(filters.from ? { $gte: new Date(filters.from) } : {}),
      ...(filters.to ? { $lte: new Date(filters.to) } : {}),
    };
  }

  const collection = db.collection(COLLECTIONS.notifications);
  const skip = (filters.page - 1) * filters.pageSize;
  const [documents, total] = await Promise.all([
    collection.find(query).sort({ createdAt: -1 }).skip(skip).limit(filters.pageSize).toArray(),
    collection.countDocuments(query),
  ]);
  return {
    notifications: documents.map(toDto),
    page: filters.page,
    pageSize: filters.pageSize,
    total,
    totalPages: total === 0 ? 0 : Math.ceil(total / filters.pageSize),
  };
}

export async function retryFailedNotification(
  db: Db,
  id: string,
  now = new Date(),
): Promise<NotificationLogDto> {
  const _id = notificationId(id);
  const collection = db.collection(COLLECTIONS.notifications);
  const updated = await collection.findOneAndUpdate(
    { _id, status: 'Failed', attemptCount: { $lt: NOTIFICATION_MAX_ATTEMPTS } },
    {
      $set: {
        status: 'Queued',
        nextAttemptAt: null,
        failureReason: null,
        errorCode: null,
        updatedAt: now,
      },
    },
    { returnDocument: 'after' },
  );
  if (updated) return toDto(updated);

  const existing = await collection.findOne({ _id }, { projection: { status: 1, attemptCount: 1 } });
  if (!existing) throw new ApiError('NOT_FOUND', 'Notification not found.');
  const attempts = storedInteger(existing.attemptCount);
  if (attempts >= NOTIFICATION_MAX_ATTEMPTS) {
    throw new ApiError('CONFLICT', 'Notification retry limit has been reached.');
  }
  throw new ApiError('CONFLICT', `Only failed notifications can be retried; current status is ${String(existing.status)}.`);
}
