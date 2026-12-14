import { createHash, createHmac, randomUUID, timingSafeEqual } from 'node:crypto';
import { ApiError } from '../server/api-envelope';

const TOKEN_TTL_SECONDS = 10 * 60;

export type GuestLookupClaims = {
  version: 1;
  scope: 'guest-booking:read';
  bookingId: string;
  issuedAt: number;
  expiresAt: number;
  nonce: string;
};

export function requireGuestLookupSecret(secret: string | null | undefined): string {
  if (!secret || secret.length < 32) {
    throw new ApiError('SERVICE_ERROR', 'Guest booking lookup is not configured.');
  }
  return secret;
}

function signature(payload: string, secret: string): Buffer {
  return createHmac('sha256', requireGuestLookupSecret(secret)).update(payload).digest();
}

export function issueGuestLookupToken(secret: string, bookingId: string, now = new Date()) {
  const issuedAt = Math.floor(now.getTime() / 1000);
  const claims: GuestLookupClaims = {
    version: 1,
    scope: 'guest-booking:read',
    bookingId,
    issuedAt,
    expiresAt: issuedAt + TOKEN_TTL_SECONDS,
    nonce: randomUUID(),
  };
  const payload = Buffer.from(JSON.stringify(claims)).toString('base64url');
  const token = `${payload}.${signature(payload, secret).toString('base64url')}`;
  return { token, claims, expiresAt: new Date(claims.expiresAt * 1000) };
}

export function verifyGuestLookupToken(secret: string, token: string, now = new Date()): GuestLookupClaims {
  const [payload, encodedSignature, extra] = token.split('.');
  if (!payload || !encodedSignature || extra) throw new ApiError('UNAUTHORIZED', 'Guest lookup token is invalid.');
  const supplied = Buffer.from(encodedSignature, 'base64url');
  const expected = signature(payload, secret);
  if (
    supplied.length !== expected.length ||
    !timingSafeEqual(Uint8Array.from(supplied), Uint8Array.from(expected))
  ) {
    throw new ApiError('UNAUTHORIZED', 'Guest lookup token is invalid.');
  }
  let claims: GuestLookupClaims;
  try { claims = JSON.parse(Buffer.from(payload, 'base64url').toString('utf8')) as GuestLookupClaims; }
  catch { throw new ApiError('UNAUTHORIZED', 'Guest lookup token is invalid.'); }
  const current = Math.floor(now.getTime() / 1000);
  if (
    claims.version !== 1 ||
    claims.scope !== 'guest-booking:read' ||
    !/^[a-f\d]{24}$/i.test(claims.bookingId) ||
    !Number.isInteger(claims.issuedAt) ||
    !Number.isInteger(claims.expiresAt) ||
    claims.issuedAt > current + 60 ||
    claims.expiresAt <= current ||
    claims.expiresAt - claims.issuedAt !== TOKEN_TTL_SECONDS ||
    typeof claims.nonce !== 'string' ||
    claims.nonce.length < 16
  ) {
    throw new ApiError('UNAUTHORIZED', 'Guest lookup token is invalid or expired.');
  }
  return claims;
}

export function guestLookupTokenHash(token: string): string {
  return createHash('sha256').update(token).digest('hex');
}
