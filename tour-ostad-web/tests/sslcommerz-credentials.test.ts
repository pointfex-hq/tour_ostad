import assert from 'node:assert/strict';
import { randomBytes } from 'node:crypto';
import { ObjectId } from 'mongodb';
import test from 'node:test';
import {
  decryptPaymentCredential,
  encryptPaymentCredential,
  parsePaymentCredentialEncryptionKey,
} from '../lib/payments/sslcommerz-credentials';
import {
  toPublicSslCommerzSettings,
  type SslCommerzSettingsRecord,
} from '../lib/payments/sslcommerz-settings';

test('encrypts and decrypts SSLCommerz Store Passwords with a 32-byte key', () => {
  const key = parsePaymentCredentialEncryptionKey(randomBytes(32).toString('hex'));
  assert.ok(key);

  const encrypted = encryptPaymentCredential('test-only-store-password', key);
  assert.equal(encrypted.algorithm, 'aes-256-gcm');
  assert.notEqual(encrypted.ciphertext, 'test-only-store-password');
  assert.equal(decryptPaymentCredential(encrypted, key), 'test-only-store-password');
});

test('rejects invalid keys and tampered encrypted payment credentials', () => {
  assert.equal(parsePaymentCredentialEncryptionKey('not-a-key'), null);
  assert.equal(parsePaymentCredentialEncryptionKey('00'.repeat(31)), null);

  const key = parsePaymentCredentialEncryptionKey(randomBytes(32).toString('hex'));
  assert.ok(key);
  const encrypted = encryptPaymentCredential('test-only-store-password', key);
  const tampered = { ...encrypted, tag: Buffer.alloc(16).toString('base64') };
  assert.throws(() => decryptPaymentCredential(tampered, key));
});

test('public payment settings never include the encrypted or plaintext Store Password', () => {
  const record: SslCommerzSettingsRecord = {
    key: 'primary',
    enabled: true,
    mode: 'Sandbox',
    storeId: 'sandbox-store',
    encryptedStorePassword: {
      algorithm: 'aes-256-gcm',
      iv: 'iv',
      ciphertext: 'encrypted-secret',
      tag: 'tag',
      keyVersion: 1,
    },
    updatedBy: new ObjectId(),
    createdAt: new Date(0),
    updatedAt: new Date(0),
  };
  const publicSettings = toPublicSslCommerzSettings(record);
  assert.deepEqual(publicSettings, {
    configured: true,
    enabled: true,
    mode: 'Sandbox',
    storeId: 'sandbox-store',
    updatedAt: new Date(0),
  });
  assert.ok(!('encryptedStorePassword' in publicSettings));
  assert.ok(!('storePassword' in publicSettings));
});
