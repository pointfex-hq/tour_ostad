import assert from 'node:assert/strict';
import test from 'node:test';
import {
  createEmailChangeOtp,
  createPasswordResetOtp,
  hashEmailChangeOtp,
  hashPasswordResetOtp,
} from '../lib/server/password-reset-otp';

const secret = 'a'.repeat(32);

test('creates a six-digit OTP whose HMAC is bound to the user and server secret', () => {
  const userId = 'user-123';
  const { code, tokenHash } = createPasswordResetOtp(secret, userId);

  assert.match(code, /^\d{6}$/);
  assert.equal(tokenHash, hashPasswordResetOtp(secret, userId, code));
  assert.notEqual(tokenHash, hashPasswordResetOtp(secret, 'user-456', code));
  assert.notEqual(tokenHash, hashPasswordResetOtp('b'.repeat(32), userId, code));
});

test('rejects short server secrets', () => {
  assert.throws(() => createPasswordResetOtp('short', 'user-123'), /at least 32 bytes/);
  assert.throws(() => hashPasswordResetOtp('short', 'user-123', '123456'), /at least 32 bytes/);
});

test('binds email-change OTPs to both the account and target email', () => {
  const userId = 'user-123';
  const targetEmail = 'new@example.com';
  const { code, tokenHash } = createEmailChangeOtp(secret, userId, targetEmail);

  assert.match(code, /^\d{6}$/);
  assert.equal(tokenHash, hashEmailChangeOtp(secret, userId, targetEmail, code));
  assert.notEqual(tokenHash, hashEmailChangeOtp(secret, 'user-456', targetEmail, code));
  assert.notEqual(tokenHash, hashEmailChangeOtp(secret, userId, 'other@example.com', code));
  assert.notEqual(tokenHash, hashEmailChangeOtp('b'.repeat(32), userId, targetEmail, code));
});

test('rejects short server secrets for email-change OTPs', () => {
  assert.throws(() => createEmailChangeOtp('short', 'user-123', 'new@example.com'), /at least 32 bytes/);
  assert.throws(() => hashEmailChangeOtp('short', 'user-123', 'new@example.com', '123456'), /at least 32 bytes/);
});
