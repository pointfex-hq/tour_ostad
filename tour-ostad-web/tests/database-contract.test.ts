import assert from 'node:assert/strict';
import test from 'node:test';
import { COLLECTIONS } from '../lib/db/collection-names';
import { assertCoreSchemaIntegrity, coreCollectionDefinitions } from '../lib/db/core-schema';
import { installCoreDatabaseSchema } from '../lib/db/install-core-schema';

function definition(name: string) {
  const value = coreCollectionDefinitions.find((item) => item.name === name);
  if (!value) throw new Error(`Missing collection definition: ${name}`);
  return value;
}

function index(name: string, indexName: string) {
  const value = definition(name).indexes.find((item) => item.name === indexName);
  if (!value) throw new Error(`Missing index ${name}.${indexName}`);
  return value;
}

test('defines every MO-01 core collection exactly once', () => {
  assert.doesNotThrow(assertCoreSchemaIntegrity);
  assert.equal(coreCollectionDefinitions.length, Object.values(COLLECTIONS).length);
  assert.deepEqual(
    new Set(coreCollectionDefinitions.map((item) => item.name)),
    new Set(Object.values(COLLECTIONS)),
  );
});

test('protects identity, booking, payment, and catalog uniqueness', () => {
  assert.equal(index(COLLECTIONS.users, 'uq_users_email_normalized').unique, true);
  assert.equal(index(COLLECTIONS.users, 'uq_users_mobile_normalized').unique, true);
  assert.equal(index(COLLECTIONS.packages, 'uq_packages_slug').unique, true);
  assert.equal(index(COLLECTIONS.bookings, 'uq_bookings_reference').unique, true);
  assert.equal(index(COLLECTIONS.payments, 'uq_payments_tran_id').unique, true);
  assert.equal(index(COLLECTIONS.gatewayTransactions, 'uq_gateway_transactions_val_id').unique, true);
  assert.equal(index(COLLECTIONS.notifications, 'uq_notifications_event_recipient_channel').unique, true);
  assert.deepEqual(index(COLLECTIONS.notifications, 'uq_notifications_event_recipient_channel').partialFilterExpression, {
    channel: 'Email',
    recipientAddress: { $type: 'string' },
  });
  assert.deepEqual(index(COLLECTIONS.notifications, 'uq_notifications_event_user_in_app').partialFilterExpression, {
    channel: 'InApp',
    recipientUserId: { $type: 'objectId' },
  });
  assert.deepEqual(index(COLLECTIONS.notifications, 'ix_notifications_admin_status_created').key, {
    status: 1,
    createdAt: -1,
  });
  assert.deepEqual(index(COLLECTIONS.cmsContent, 'ix_cms_public_slug_language_schedule').key, {
    slug: 1,
    language: 1,
    status: 1,
    startsAt: 1,
    endsAt: 1,
  });
});

test('defines expiry indexes for seat holds and authentication tokens', () => {
  assert.equal(index(COLLECTIONS.seatHolds, 'ttl_seat_holds_expires_at').expireAfterSeconds, 0);
  assert.equal(index(COLLECTIONS.authTokens, 'ttl_auth_tokens_expires_at').expireAfterSeconds, 0);
});

test('rejects double precision values for money fields', () => {
  const packageSchema = definition(COLLECTIONS.packages).validator.$jsonSchema;
  assert.deepEqual(packageSchema.properties.startingPrice.properties.amount.bsonType, ['int', 'long', 'decimal']);
  assert.ok(!packageSchema.properties.startingPrice.properties.amount.bsonType.includes('double'));
});

test('installer creates missing collections and updates existing validators without destructive drops', async () => {
  const created: string[] = [];
  const modified: string[] = [];
  const indexed: string[] = [];
  const existingName = COLLECTIONS.users;

  const fakeDb = {
    listCollections: () => ({ toArray: async () => [{ name: existingName }] }),
    command: async (command: { collMod: string }) => {
      modified.push(command.collMod);
      return { ok: 1 };
    },
    createCollection: async (name: string) => {
      created.push(name);
      return {};
    },
    collection: (name: string) => ({
      createIndexes: async (indexes: Array<{ name?: string }>) => {
        indexed.push(name);
        return indexes.map((item) => item.name ?? 'unnamed');
      },
    }),
  };

  const result = await installCoreDatabaseSchema(fakeDb as never);

  assert.deepEqual(modified, [existingName]);
  assert.equal(created.length, coreCollectionDefinitions.length - 1);
  assert.equal(indexed.length, coreCollectionDefinitions.length);
  assert.equal(result.collections.length, coreCollectionDefinitions.length);
  assert.equal(result.collections.find((item) => item.name === existingName)?.action, 'updated');
  assert.ok(!('dropCollection' in fakeDb));
});
