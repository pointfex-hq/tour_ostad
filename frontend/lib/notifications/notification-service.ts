import type { Collection, Db, ObjectId } from 'mongodb';
import { COLLECTIONS } from '../db/collection-names';
import type { EmailSender } from './email-sender';
import { EmailDeliveryError } from './email-sender';
import {
  SEED_NOTIFICATION_TEMPLATES,
  type NotificationLanguage,
  type NotificationTemplate,
  type NotificationTemplateKey,
} from './template-catalog';
import { renderNotificationTemplate } from './template-engine';

type NotificationTemplateDocument = NotificationTemplate & {
  active: boolean;
  createdAt: Date;
  updatedAt: Date;
};

type NotificationDocument = {
  recipientUserId?: ObjectId;
  recipientAddress: string;
  eventId: string;
  subjectType: string;
  subjectId: string;
  templateKey: NotificationTemplateKey;
  channel: 'Email';
  status: 'Queued' | 'Sending' | 'Sent' | 'Failed';
  subject: string;
  body: string;
  data: Record<string, unknown> | null;
  attemptCount: number;
  nextAttemptAt: Date | null;
  sentAt: Date | null;
  readAt: Date | null;
  failureReason: string | null;
  providerMessageId: string | null;
  errorCode: string | null;
  createdAt: Date;
  updatedAt: Date;
};

export type QueueEmailNotificationInput = {
  recipientUserId?: ObjectId;
  recipientAddress: string;
  eventId: string;
  subjectType: string;
  subjectId: string;
  templateKey: NotificationTemplateKey;
  language: NotificationLanguage;
  variables: Readonly<Record<string, string | number>>;
  data?: Record<string, unknown>;
};

function normalizeEmail(value: string): string {
  const normalized = value.trim().toLowerCase();
  if (!/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(normalized) || normalized.length > 254) {
    throw new Error('A valid notification recipient email is required.');
  }
  return normalized;
}

function templateCollection(db: Db): Collection<NotificationTemplateDocument> {
  return db.collection<NotificationTemplateDocument>(COLLECTIONS.notificationTemplates);
}

function notificationCollection(db: Db): Collection<NotificationDocument> {
  return db.collection<NotificationDocument>(COLLECTIONS.notifications);
}

export async function seedNotificationTemplates(db: Db, now = new Date()): Promise<number> {
  if (SEED_NOTIFICATION_TEMPLATES.length === 0) return 0;
  const result = await templateCollection(db).bulkWrite(
    SEED_NOTIFICATION_TEMPLATES.map((template) => ({
      updateOne: {
        filter: { key: template.key, channel: template.channel, language: template.language },
        update: {
          $setOnInsert: { ...template, active: true, createdAt: now },
          $set: { updatedAt: now },
        },
        upsert: true,
      },
    })),
    { ordered: false },
  );
  return result.upsertedCount;
}

async function resolveEmailTemplate(
  db: Db,
  key: NotificationTemplateKey,
  language: NotificationLanguage,
): Promise<NotificationTemplate> {
  const stored = await templateCollection(db).findOne({ key, channel: 'Email', language });
  if (stored) {
    if (!stored.active) throw new Error(`Email template ${key}/${language} is disabled.`);
    return { key: stored.key, channel: 'Email', language: stored.language, subject: stored.subject, body: stored.body };
  }

  const builtin = SEED_NOTIFICATION_TEMPLATES.find(
    (template) => template.key === key && template.channel === 'Email' && template.language === language,
  );
  if (!builtin) throw new Error(`No active email template for ${key}/${language}.`);
  return builtin;
}

export async function queueEmailNotification(
  db: Db,
  input: QueueEmailNotificationInput,
  now = new Date(),
): Promise<{ id: ObjectId; deduplicated: boolean }> {
  const recipientAddress = normalizeEmail(input.recipientAddress);
  const templates = await resolveEmailTemplate(db, input.templateKey, input.language);
  const rendered = renderNotificationTemplate(templates, input.variables);
  if (!rendered.subject) throw new Error(`Email template ${input.templateKey} requires a subject.`);

  const collection = notificationCollection(db);
  const existingFilter = { eventId: input.eventId, recipientAddress, channel: 'Email' as const };
  const existing = await collection.findOne(existingFilter, { projection: { _id: 1 } });
  if (existing) return { id: existing._id, deduplicated: true };

  try {
    const result = await collection.insertOne({
      ...(input.recipientUserId ? { recipientUserId: input.recipientUserId } : {}),
      recipientAddress,
      eventId: input.eventId,
      subjectType: input.subjectType,
      subjectId: input.subjectId,
      templateKey: input.templateKey,
      channel: 'Email',
      status: 'Queued',
      subject: rendered.subject,
      body: rendered.body,
      data: input.data ?? null,
      attemptCount: 0,
      nextAttemptAt: null,
      sentAt: null,
      readAt: null,
      failureReason: null,
      providerMessageId: null,
      errorCode: null,
      createdAt: now,
      updatedAt: now,
    });
    return { id: result.insertedId, deduplicated: false };
  } catch (error) {
    if ((error as { code?: number }).code !== 11000) throw error;
    const duplicate = await collection.findOne(existingFilter, { projection: { _id: 1 } });
    if (!duplicate) throw error;
    return { id: duplicate._id, deduplicated: true };
  }
}

function safeFailureReason(error: unknown): string {
  if (error instanceof EmailDeliveryError) return error.message.slice(0, 500);
  return 'Email provider rejected the delivery request.';
}

export async function processNextQueuedEmail(
  db: Db,
  sender: EmailSender,
  now = new Date(),
): Promise<'idle' | 'sent' | 'failed'> {
  const collection = notificationCollection(db);
  const claimed = await collection.findOneAndUpdate(
    { channel: 'Email', status: 'Queued' },
    { $set: { status: 'Sending', updatedAt: now }, $inc: { attemptCount: 1 } },
    { sort: { createdAt: 1 }, returnDocument: 'after' },
  );
  if (!claimed) return 'idle';

  try {
    const delivered = await sender.send({
      to: claimed.recipientAddress,
      subject: claimed.subject,
      text: claimed.body,
      idempotencyKey: claimed.eventId,
    });
    await collection.updateOne(
      { _id: claimed._id, status: 'Sending' },
      {
        $set: {
          status: 'Sent',
          sentAt: now,
          providerMessageId: delivered.providerMessageId,
          failureReason: null,
          errorCode: null,
          updatedAt: now,
        },
      },
    );
    return 'sent';
  } catch (error) {
    await collection.updateOne(
      { _id: claimed._id, status: 'Sending' },
      {
        $set: {
          status: 'Failed',
          failureReason: safeFailureReason(error),
          errorCode: error instanceof EmailDeliveryError ? error.code : 'PROVIDER_ERROR',
          updatedAt: now,
        },
      },
    );
    return 'failed';
  }
}

export async function processQueuedEmails(
  db: Db,
  sender: EmailSender,
  options: { limit?: number; now?: () => Date } = {},
): Promise<{ sent: number; failed: number }> {
  const limit = Math.min(Math.max(options.limit ?? 25, 1), 100);
  const result = { sent: 0, failed: 0 };
  for (let index = 0; index < limit; index += 1) {
    const outcome = await processNextQueuedEmail(db, sender, options.now?.() ?? new Date());
    if (outcome === 'idle') break;
    result[outcome] += 1;
  }
  return result;
}
