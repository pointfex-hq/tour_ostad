# Frontend/Backend Integration Map

## Route map

| Frontend route | UI responsibility | Backend call(s) |
|---|---|---|
| `/` | Hero, search, featured tours, story sections | `GET /api/v1/home` |
| `/catalog` | Search, filters, sorting, cards, pagination | `GET /api/v1/packages` |
| `/tours/[slug]` | Package detail, itinerary, departures, booking handoff | `GET /api/v1/packages/:slug`, `GET /api/v1/departures/:id/availability` |
| `/auth/login` | Login and lockout errors | `POST /api/v1/auth/login` |
| `/auth/register` | Registration and duplicate-field errors | `POST /api/v1/auth/register` |
| `/auth/verify` | Verify email token | `POST /api/v1/auth/verify-email` |
| `/auth/reset-password` | Reset password token flow | `POST /api/v1/auth/forgot-password`, `POST /api/v1/auth/reset-password` |
| `/account` | Profile, notification summary, booking summary | `GET/PATCH /api/v1/me`, `GET /api/v1/bookings`, `GET /api/v1/notifications` |
| `/bookings` | Full customer booking history | `GET /api/v1/bookings` |
| `/guest-lookup` | Guest booking lookup form | `POST /api/v1/bookings/guest-lookup` |
| `/checkout/[bookingId]` | Hold summary, payment choice, retry | `POST /api/v1/bookings/holds`, `POST /api/v1/payments/init` |
| `/payment/[paymentId]` | Manual fallback and payment status | `GET /api/v1/payments/:id`, `POST /api/v1/payments/manual`, `POST /api/v1/payments/:id/retry` |
| `/admin` | Metrics, alerts, departures, payments | `GET /api/v1/admin/*` |
| `/staff` | Assigned tour, manifest, checkpoints, incidents | `GET/POST /api/v1/staff/*`, `/api/v1/departures/:id/*`, `/api/v1/incidents` |
| `/contact` | Inquiry form and confirmation | `POST /api/v1/inquiries` |
| `/faq`, `/terms`, `/about` | CMS/static content | `GET /api/v1/cms/public/:slug` |

## Client boundary

All frontend API requests must pass through `lib/api-client.ts`. It is responsible for:

- Prefixing `/api/v1`.
- Sending session credentials.
- Adding JSON headers and CSRF data for mutations.
- Adding `Idempotency-Key` to booking/payment/refund mutations.
- Parsing the shared error envelope.
- Returning typed domain data.
- Invalidating/refetching affected data after mutations.

## Server-authoritative rules

- Seat availability is never trusted from browser state.
- Price totals and discounts are always recalculated by the server.
- Payment is never marked verified by a browser redirect.
- SSLCommerz IPN plus validation API is authoritative.
- Guest lookup returns a short-lived access token and must be rate-limited.
- Role and ownership checks are enforced in the API, not only in the UI.

## Merge contract

Backend changes should preserve these concepts and statuses:

- Booking: `Pending`, `Confirmed`, `Cancelled`, `Completed`, `Rejected`.
- Payment: `Pending`, `PendingVerification`, `Verified`, `Rejected`, `Failed`, `Refunded`.
- Availability: `available`, `limited`, `sold_out`, `not_open`.
- Departure: `Draft`, `Published`, `Scheduled`, `InProgress`, `Completed`, `Cancelled`.

Shared response envelope:

```json
{
  "data": {},
  "meta": { "requestId": "req_123" }
}
```

Shared error envelope:

```json
{
  "error": {
    "code": "INSUFFICIENT_SEATS",
    "message": "Only 2 seats remain.",
    "fields": {},
    "correlationId": "req_123"
  }
}
```
