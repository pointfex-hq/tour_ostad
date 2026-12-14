# MO-14 Guest Booking Lookup

## Endpoint

```text
POST /api/v1/bookings/guest-lookup
```

Request:

```json
{ "reference": "TO-2026-12AB34CD", "email": "guest@example.com" }
```

The route normalizes both fields and performs one exact compound lookup. An unknown reference and a correct reference with the wrong email both return the same `Booking not found` response. The successful summary excludes customer name, email, mobile, participant names, and other PII.

## Access token

- HMAC-SHA256 signed, scoped to `guest-booking:read`, and valid for 10 minutes.
- The token hash is stored in `authTokens` with a TTL expiry and booking-specific index.
- `GUEST_LOOKUP_TOKEN_SECRET` must contain at least 32 random characters.
- The token is intended for the later protected booking-detail endpoint; it is never written to logs.

## Security

- Ten attempts per IP per 15-minute window in the current shared rate-limit contract.
- `Cache-Control: private, no-store` on success and failure.
- Successful lookups are audited without recording the submitted email or reference.
- The in-memory limiter must move to the shared store before horizontal production scaling, as documented by RH-03.
