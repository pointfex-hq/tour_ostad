import assert from 'node:assert/strict';
import test from 'node:test';
import { COLLECTIONS } from '../lib/db/collection-names';
import { coreCollectionDefinitions } from '../lib/db/core-schema';
import { guestLookupFilter } from '../lib/bookings/guest-lookup-repository';
import {
  guestLookupTokenHash,
  issueGuestLookupToken,
  requireGuestLookupSecret,
  verifyGuestLookupToken,
} from '../lib/bookings/guest-lookup-token';
import { guestLookupSchema } from '../lib/bookings/guest-lookup-validation';

const secret = 'test-only-guest-lookup-secret-with-32-characters';
const bookingId = '507f1f77bcf86cd799439011';

test('normalizes exact guest lookup identity and rejects extra fields', () => {
  const parsed = guestLookupSchema.parse({ reference: ' to-2026-abcd1234 ', email: 'Guest@Example.COM' });
  assert.deepEqual(parsed, { reference: 'TO-2026-ABCD1234', email: 'guest@example.com' });
  assert.deepEqual(guestLookupFilter(parsed), {
    reference: 'TO-2026-ABCD1234',
    guestEmailNormalized: 'guest@example.com',
  });
  assert.equal(guestLookupSchema.safeParse({ ...parsed, bookingId }).success, false);
});

test('issues a ten-minute signed token and rejects tampering or expiry', () => {
  const now = new Date('2026-12-14T12:00:00.000Z');
  const issued = issueGuestLookupToken(secret, bookingId, now);
  const claims = verifyGuestLookupToken(secret, issued.token, now);
  assert.equal(claims.bookingId, bookingId);
  assert.equal(claims.expiresAt - claims.issuedAt, 600);
  assert.equal(guestLookupTokenHash(issued.token).length, 64);
  assert.throws(() => verifyGuestLookupToken(secret, `${issued.token}x`, now));
  assert.throws(() => verifyGuestLookupToken(secret, issued.token, new Date(now.getTime() + 601_000)));
  assert.throws(() => requireGuestLookupSecret('short-secret'));
});

test('guest token storage has booking lookup and TTL indexes', () => {
  const tokens = coreCollectionDefinitions.find((definition) => definition.name === COLLECTIONS.authTokens);
  assert.ok(tokens);
  assert.ok(tokens.indexes.some((index) => index.name === 'ix_auth_tokens_booking_type_expiry'));
  assert.equal(tokens.indexes.find((index) => index.name === 'ttl_auth_tokens_expires_at')?.expireAfterSeconds, 0);
});
