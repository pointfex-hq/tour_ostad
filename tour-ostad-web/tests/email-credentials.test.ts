import assert from 'node:assert/strict';
import { randomBytes } from 'node:crypto';
import test from 'node:test';
import {
  decryptEmailCredential,
  encryptEmailCredential,
  parseEmailCredentialEncryptionKey,
} from '../lib/notifications/email-credentials';

test('encrypts and decrypts Gmail app passwords with a 32-byte key', () => {
  const encodedKey = randomBytes(32).toString('hex');
  const key = parseEmailCredentialEncryptionKey(encodedKey);
  assert.ok(key);

  const encrypted = encryptEmailCredential('test-only-app-password', key);
  assert.equal(encrypted.algorithm, 'aes-256-gcm');
  assert.notEqual(encrypted.ciphertext, 'test-only-app-password');
  assert.equal(decryptEmailCredential(encrypted, key), 'test-only-app-password');
});

test('rejects invalid keys and tampered encrypted credentials', () => {
  assert.equal(parseEmailCredentialEncryptionKey('not-a-key'), null);
  assert.equal(parseEmailCredentialEncryptionKey('00'.repeat(31)), null);

  const key = parseEmailCredentialEncryptionKey(randomBytes(32).toString('hex'));
  assert.ok(key);
  const encrypted = encryptEmailCredential('test-only-app-password', key);
  const tampered = { ...encrypted, tag: Buffer.alloc(16).toString('base64') };
  assert.throws(() => decryptEmailCredential(tampered, key));
});
