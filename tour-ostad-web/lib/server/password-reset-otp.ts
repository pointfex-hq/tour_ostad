import { createHmac, randomInt } from 'node:crypto';

export function createPasswordResetOtp(secret: string, userId: string): {
  code: string;
  tokenHash: string;
} {
  if (Buffer.byteLength(secret) < 32) {
    throw new Error('Password reset OTP requires a server secret of at least 32 bytes.');
  }
  const code = String(randomInt(100_000, 1_000_000));
  const tokenHash = createHmac('sha256', secret)
    .update(`${userId}:${code}`)
    .digest('hex');
  return { code, tokenHash };
}

export function hashPasswordResetOtp(secret: string, userId: string, code: string): string {
  if (Buffer.byteLength(secret) < 32) {
    throw new Error('Password reset OTP requires a server secret of at least 32 bytes.');
  }
  return createHmac('sha256', secret)
    .update(`${userId}:${code}`)
    .digest('hex');
}
