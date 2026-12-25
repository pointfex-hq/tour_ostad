import { createHmac, randomInt } from 'node:crypto';

function createOtp(secret: string, binding: string, purpose: string) {
  if (Buffer.byteLength(secret) < 32) {
    throw new Error(`${purpose} OTP requires a server secret of at least 32 bytes.`);
  }
  const code = String(randomInt(100_000, 1_000_000));
  const tokenHash = createHmac('sha256', secret)
    .update(`${binding}:${code}`)
    .digest('hex');
  return { code, tokenHash };
}

function hashOtp(secret: string, binding: string, code: string, purpose: string): string {
  if (Buffer.byteLength(secret) < 32) {
    throw new Error(`${purpose} OTP requires a server secret of at least 32 bytes.`);
  }
  return createHmac('sha256', secret)
    .update(`${binding}:${code}`)
    .digest('hex');
}

export function createPasswordResetOtp(secret: string, userId: string): {
  code: string;
  tokenHash: string;
} {
  return createOtp(secret, userId, 'Password reset');
}

export function hashPasswordResetOtp(secret: string, userId: string, code: string): string {
  return hashOtp(secret, userId, code, 'Password reset');
}

export function createEmailChangeOtp(
  secret: string,
  userId: string,
  targetEmail: string,
): { code: string; tokenHash: string } {
  return createOtp(secret, `email-change:${userId}:${targetEmail}`, 'Email change');
}

export function hashEmailChangeOtp(
  secret: string,
  userId: string,
  targetEmail: string,
  code: string,
): string {
  return hashOtp(secret, `email-change:${userId}:${targetEmail}`, code, 'Email change');
}
