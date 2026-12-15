import assert from 'node:assert/strict';
import test from 'node:test';
import { ObjectId } from 'mongodb';
import { COLLECTIONS } from '../lib/db/collection-names';
import { EmailDeliveryError, type EmailMessage } from '../lib/notifications/email-sender';
import { classifySmtpFailure } from '../lib/notifications/gmail-email-sender';
import {
  processNextQueuedEmail,
  queueEmailNotification,
  queueInAppNotification,
  seedNotificationTemplates,
} from '../lib/notifications/notification-service';
import {
  APPENDIX_D_NOTIFICATION_INVENTORY,
  NOTIFICATION_TEMPLATE_KEYS,
  SEED_NOTIFICATION_TEMPLATES,
} from '../lib/notifications/template-catalog';
import { NotificationTemplateError, renderNotificationTemplate } from '../lib/notifications/template-engine';

type StoredDocument = Record<string, unknown> & { _id: ObjectId };

test('reports Gmail credential and connection failures with actionable messages', () => {
  const authFailure = classifySmtpFailure(Object.assign(new Error('authentication failed'), {
    code: 'EAUTH',
    responseCode: 535,
  }));
  assert.equal(authFailure.code, 'SMTP_AUTH_FAILED');
  assert.match(authFailure.message, /Gmail App Password/i);

  const connectionFailure = classifySmtpFailure(Object.assign(new Error('timeout'), {
    code: 'ETIMEDOUT',
  }));
  assert.equal(connectionFailure.code, 'SMTP_CONNECTION_FAILED');
});

function createFakeDb() {
  const notifications: StoredDocument[] = [];
  const seededTemplates: unknown[] = [];

  const templates = {
    findOne: async () => null,
    bulkWrite: async (operations: unknown[]) => {
      seededTemplates.push(...operations);
      return { upsertedCount: operations.length };
    },
  };

  const queue = {
    findOne: async (filter: Record<string, unknown>) =>
      notifications.find((document) =>
        Object.entries(filter).every(([key, value]) => document[key] === value),
      ) ?? null,
    insertOne: async (document: Record<string, unknown>) => {
      const duplicate = notifications.some(
        (item) =>
          item.eventId === document.eventId &&
          item.channel === document.channel &&
          (document.channel === 'Email'
            ? item.recipientAddress === document.recipientAddress
            : item.recipientUserId === document.recipientUserId),
      );
      if (duplicate) throw Object.assign(new Error('duplicate'), { code: 11000 });
      const insertedId = new ObjectId();
      notifications.push({ ...document, _id: insertedId });
      return { insertedId };
    },
    findOneAndUpdate: async (filter: Record<string, unknown>, update: Record<string, Record<string, unknown>>) => {
      const document = notifications.find((item) =>
        Object.entries(filter).every(([key, value]) => item[key] === value),
      );
      if (!document) return null;
      Object.assign(document, update.$set);
      for (const [key, amount] of Object.entries(update.$inc ?? {})) {
        document[key] = Number(document[key] ?? 0) + Number(amount);
      }
      return document;
    },
    updateOne: async (filter: Record<string, unknown>, update: Record<string, Record<string, unknown>>) => {
      const document = notifications.find((item) =>
        Object.entries(filter).every(([key, value]) => item[key] === value),
      );
      if (document) Object.assign(document, update.$set);
      return { matchedCount: document ? 1 : 0 };
    },
  };

  return {
    db: {
      collection: (name: string) => (name === COLLECTIONS.notificationTemplates ? templates : queue),
    },
    notifications,
    seededTemplates,
  };
}

const bookingSubmitted = SEED_NOTIFICATION_TEMPLATES.find(
  (template) => template.key === 'booking.submitted' && template.channel === 'Email' && template.language === 'en',
);

test('catalog covers every Appendix D template key without enabling unapproved external transports', () => {
  const inventoryKeys = new Set(APPENDIX_D_NOTIFICATION_INVENTORY.flatMap((item) => item.templateKeys));
  const seededChannels = new Set<string>(SEED_NOTIFICATION_TEMPLATES.map((template) => template.channel));
  assert.deepEqual(inventoryKeys, new Set(NOTIFICATION_TEMPLATE_KEYS));
  assert.equal(seededChannels.has('SMS'), false);
  assert.equal(seededChannels.has('WhatsApp'), false);
});

test('template renderer fills variables and rejects missing values', () => {
  assert.ok(bookingSubmitted);
  const rendered = renderNotificationTemplate(bookingSubmitted, {
    bookingReference: 'TO-42',
    tourName: 'Sajek Valley',
  });
  assert.match(rendered.subject ?? '', /TO-42/);
  assert.match(rendered.body, /Sajek Valley/);
  assert.throws(
    () => renderNotificationTemplate(bookingSubmitted, { bookingReference: 'TO-42' }),
    NotificationTemplateError,
  );
});

test('template seed is idempotent upsert data for all supported variants', async () => {
  const fake = createFakeDb();
  const count = await seedNotificationTemplates(fake.db as never, new Date('2026-12-14T00:00:00Z'));
  assert.equal(count, SEED_NOTIFICATION_TEMPLATES.length);
  assert.equal(fake.seededTemplates.length, SEED_NOTIFICATION_TEMPLATES.length);
});

test('email enqueue normalizes recipient and deduplicates one logical dispatch', async () => {
  const fake = createFakeDb();
  const input = {
    recipientAddress: ' Customer@Example.COM ',
    eventId: 'booking:TO-42:submitted',
    subjectType: 'Booking',
    subjectId: 'TO-42',
    templateKey: 'booking.submitted' as const,
    language: 'en' as const,
    variables: { bookingReference: 'TO-42', tourName: 'Sajek Valley' },
  };

  const first = await queueEmailNotification(fake.db as never, input);
  const second = await queueEmailNotification(fake.db as never, input);

  assert.equal(first.deduplicated, false);
  assert.equal(second.deduplicated, true);
  assert.equal(second.id.toHexString(), first.id.toHexString());
  assert.equal(fake.notifications[0].recipientAddress, 'customer@example.com');
  assert.equal(fake.notifications[0].status, 'Queued');
});

test('in-app enqueue renders and deduplicates customer events without a provider', async () => {
  const fake = createFakeDb();
  const recipientUserId = new ObjectId();
  const input = {
    recipientUserId,
    eventId: 'reminder:booking-42:departure-42:3d',
    subjectType: 'Departure',
    subjectId: 'departure-42',
    templateKey: 'tour.reminder' as const,
    language: 'en' as const,
    variables: {
      tourName: 'Sajek Valley',
      daysBefore: 3,
      departureDate: '17 Dec 2026',
      bookingReference: 'TO-42',
      meetingPoint: 'Dhaka',
    },
  };

  const first = await queueInAppNotification(fake.db as never, input);
  const second = await queueInAppNotification(fake.db as never, input);

  assert.equal(first.deduplicated, false);
  assert.equal(second.deduplicated, true);
  assert.equal(fake.notifications[0].channel, 'InApp');
  assert.equal(fake.notifications[0].status, 'Sent');
  assert.equal(fake.notifications[0].recipientUserId, recipientUserId);
  assert.match(String(fake.notifications[0].body), /Sajek Valley/);
});

test('worker claims and sends queued email through the provider adapter', async () => {
  const fake = createFakeDb();
  await queueEmailNotification(fake.db as never, {
    recipientAddress: 'customer@example.com',
    eventId: 'booking:TO-43:submitted',
    subjectType: 'Booking',
    subjectId: 'TO-43',
    templateKey: 'booking.submitted',
    language: 'en',
    variables: { bookingReference: 'TO-43', tourName: 'Sundarbans' },
  });
  const messages: EmailMessage[] = [];
  const outcome = await processNextQueuedEmail(fake.db as never, {
    send: async (message) => {
      messages.push(message);
      return { providerMessageId: 'provider-43' };
    },
  });

  assert.equal(outcome, 'sent');
  assert.equal(messages.length, 1);
  assert.equal(messages[0].idempotencyKey, 'booking:TO-43:submitted');
  assert.equal(fake.notifications[0].status, 'Sent');
  assert.equal(fake.notifications[0].providerMessageId, 'provider-43');
  assert.equal(fake.notifications[0].attemptCount, 1);
});

test('provider failure is recorded safely and never escapes into the business flow', async () => {
  const fake = createFakeDb();
  await queueEmailNotification(fake.db as never, {
    recipientAddress: 'customer@example.com',
    eventId: 'payment:TO-44:pending',
    subjectType: 'Booking',
    subjectId: 'TO-44',
    templateKey: 'payment.pending',
    language: 'en',
    variables: { bookingReference: 'TO-44' },
  });
  const outcome = await processNextQueuedEmail(fake.db as never, {
    send: async () => {
      throw new EmailDeliveryError('TEMP_UNAVAILABLE', 'Provider temporarily unavailable');
    },
  });

  assert.equal(outcome, 'failed');
  assert.equal(fake.notifications[0].status, 'Failed');
  assert.equal(fake.notifications[0].errorCode, 'TEMP_UNAVAILABLE');
  assert.equal(fake.notifications[0].failureReason, 'Provider temporarily unavailable');
});
