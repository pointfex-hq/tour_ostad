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
  assert.equal(index(COLLECTIONS.emailSettings, 'uq_email_settings_key').unique, true);
  assert.equal(index(COLLECTIONS.paymentGatewaySettings, 'uq_payment_gateway_settings_key').unique, true);
  assert.equal(index(COLLECTIONS.workspaceKeySettings, 'uq_workspace_key_settings_role').unique, true);
  assert.equal(index(COLLECTIONS.companySettings, 'uq_company_settings_key').unique, true);
});

test('stores company defaults and constrains supported currency, timezone, and hold duration', () => {
  const schema = definition(COLLECTIONS.companySettings).validator.$jsonSchema;
  assert.deepEqual(schema.properties.currency.enum, ['BDT']);
  assert.deepEqual(schema.properties.timezone.enum, ['Asia/Dhaka']);
  assert.equal(schema.properties.holdDurationMinutes.minimum, 5);
  assert.equal(schema.properties.holdDurationMinutes.maximum, 60);
});

test('allows optional package tags and itinerary schedule slots for existing records', () => {
  const packageSchema = definition(COLLECTIONS.packages).validator.$jsonSchema;
  const itinerarySchema = definition(COLLECTIONS.itineraryDays).validator.$jsonSchema;

  assert.deepEqual(packageSchema.properties.tag.bsonType, ['string', 'null']);
  assert.equal(packageSchema.required.includes('tag'), false);
  assert.equal(itinerarySchema.required.includes('slots'), false);
  assert.equal(itinerarySchema.properties.slots.maxItems, 24);
  assert.deepEqual(
    itinerarySchema.properties.slots.items.required,
    ['time', 'window', 'activity'],
  );
});

test('supports itinerary-derived checkpoint days and activity details', () => {
  const checkpointSchema = definition(COLLECTIONS.departureCheckpoints).validator.$jsonSchema;
  assert.equal(checkpointSchema.required.includes('dayNumber'), false);
  assert.equal(checkpointSchema.required.includes('description'), false);
  assert.deepEqual(checkpointSchema.properties.dayNumber.bsonType, ['int', 'long']);
  assert.deepEqual(checkpointSchema.properties.description.bsonType, ['string', 'null']);
  assert.deepEqual(index(COLLECTIONS.departureCheckpoints, 'ix_checkpoints_departure_day_time').key, {
    departureId: 1,
    dayNumber: 1,
    scheduledTime: 1,
  });
});

test('preserves metadata needed to render previously saved Unsplash images', () => {
  const mediaSchema = definition(COLLECTIONS.mediaAssets).validator.$jsonSchema;
  assert.deepEqual(mediaSchema.properties.provider.enum, ['Cloudinary', 'Unsplash']);
  for (const field of ['imageUrl', 'photographerUrl', 'sourceUrl']) {
    assert.equal(mediaSchema.required.includes(field), false);
    assert.deepEqual(mediaSchema.properties[field].bsonType, ['string', 'null']);
  }
});

test('validates custom tour requests and indexes the admin work queue', () => {
  const definitionValue = definition(COLLECTIONS.customTours);
  const schema = definitionValue.validator.$jsonSchema;
  assert.deepEqual(schema.properties.status.enum, ['New', 'Reviewing', 'Contacted', 'Closed']);
  assert.deepEqual(schema.properties.adminNotes.bsonType, ['string', 'null']);
  assert.deepEqual(index(COLLECTIONS.customTours, 'ix_custom_tours_status_created').key, {
    status: 1,
    createdAt: -1,
  });
});

test('stores profile details and password-change time with the account', () => {
  const userSchema = definition(COLLECTIONS.users).validator.$jsonSchema;
  for (const field of ['profession', 'officeLocation', 'bio', 'avatarUrl']) {
    assert.deepEqual(userSchema.properties[field].bsonType, ['string', 'null']);
  }
  assert.deepEqual(userSchema.properties.passwordChangedAt.bsonType, ['date', 'null']);
});

test('stores email credentials only as versioned authenticated ciphertext', () => {
  const schema = definition(COLLECTIONS.emailSettings).validator.$jsonSchema;
  assert.deepEqual(
    schema.properties.encryptedAppPassword.properties.algorithm.enum,
    ['aes-256-gcm'],
  );
  assert.deepEqual(
    schema.properties.encryptedAppPassword.required,
    ['algorithm', 'iv', 'ciphertext', 'tag', 'keyVersion'],
  );
});

test('stores SSLCommerz credentials only as versioned authenticated ciphertext', () => {
  const schema = definition(COLLECTIONS.paymentGatewaySettings).validator.$jsonSchema;
  assert.deepEqual(
    schema.properties.encryptedStorePassword.properties.algorithm.enum,
    ['aes-256-gcm'],
  );
  assert.deepEqual(
    schema.properties.encryptedStorePassword.required,
    ['algorithm', 'iv', 'ciphertext', 'tag', 'keyVersion'],
  );
  assert.ok(!('storePassword' in schema.properties));
});

test('stores workspace access keys only as salted Scrypt hashes', () => {
  const schema = definition(COLLECTIONS.workspaceKeySettings).validator.$jsonSchema;
  assert.deepEqual(schema.properties.keyHash.properties.algorithm.enum, ['scrypt-v1']);
  assert.deepEqual(schema.properties.keyHash.required, ['algorithm', 'salt', 'digest']);
  assert.ok(!('key' in schema.properties));
});

test('preserves staff history metadata when removing an account from the directory', () => {
  const staffSchema = definition(COLLECTIONS.staff).validator.$jsonSchema;
  assert.deepEqual(staffSchema.properties.deletedAt.bsonType, ['date', 'null']);
  assert.deepEqual(staffSchema.properties.deletedBy.bsonType, ['objectId', 'null']);
});

test('defines expiry indexes for seat holds and authentication tokens', () => {
  assert.equal(index(COLLECTIONS.seatHolds, 'ttl_seat_holds_expires_at').expireAfterSeconds, 0);
  assert.equal(index(COLLECTIONS.authTokens, 'ttl_auth_tokens_expires_at').expireAfterSeconds, 0);
  assert.ok(definition(COLLECTIONS.authTokens).validator.$jsonSchema.properties.type.enum.includes('PasswordResetOtp'));
  assert.ok(definition(COLLECTIONS.authTokens).validator.$jsonSchema.properties.type.enum.includes('EmailChange'));
  assert.ok(definition(COLLECTIONS.authTokens).validator.$jsonSchema.properties.type.enum.includes('EmailChangeOtp'));
});

test('allows optional company branding fields for existing settings records', () => {
  const companySettings = definition(COLLECTIONS.companySettings).validator.$jsonSchema;
  assert.deepEqual(companySettings.properties.brandLogoUrl.bsonType, ['string', 'null']);
  assert.deepEqual(companySettings.properties.brandName.bsonType, ['string', 'null']);
  assert.ok(!companySettings.required.includes('brandLogoUrl'));
  assert.ok(!companySettings.required.includes('brandName'));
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
