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
| `/checkout/[bookingId]` | Hold summary, participant submission, payment choice, retry | `POST /api/v1/bookings/holds`, `POST /api/v1/bookings/:id/submit`, `POST /api/v1/payments/init` |
| `/payment/[paymentId]` | Manual fallback and payment status | `GET /api/v1/payments/:id`, `POST /api/v1/payments/manual`, `POST /api/v1/payments/:id/retry` |
| `/admin` | Metrics, alerts, departures, payments | `GET /api/v1/admin/*` |
| `/admin/bookings` | Booking queue, payment review, booking approval/rejection | `GET /api/v1/admin/bookings`, `POST /api/v1/admin/bookings/:id/approve`, `POST /api/v1/admin/bookings/:id/reject` |
| `/admin/tours` | Package/departure list and create-tour handoff | `GET/POST /api/v1/admin/packages`, `GET/POST /api/v1/admin/departures` |
| `/admin/participants` | Masked participant manifest and export handoff | `GET /api/v1/admin/participants`, `GET /api/v1/admin/participants/export` |
| `/admin/cms` | Localized public content cards and editor handoff | `GET/PATCH /api/v1/admin/cms/:slug` |
| `/admin/staff` | Staff list, assignments, and invitation handoff | `GET/POST /api/v1/admin/staff`, `PATCH /api/v1/admin/staff/:id` |
| `/admin/reports` | Revenue, occupancy, package performance, export | `GET /api/v1/admin/reports` |
| `/admin/settings` | Booking defaults, payment channels, workspace settings | `GET/PATCH /api/v1/admin/settings` |
| `/staff` | Assigned tour, manifest, checkpoints, incidents | `GET/POST /api/v1/staff/*`, `/api/v1/departures/:id/*`, `/api/v1/incidents` |
| `/staff/manifest` | Guest arrival tracking | `GET/PATCH /api/v1/staff/manifests/:departureId` |
| `/staff/checkpoints` | Departure checkpoint updates | `GET/PATCH /api/v1/departures/:id/checkpoints` |
| `/staff/incidents` | Staff incident report form | `POST /api/v1/incidents` |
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

## Latest frontend UI QA update — 09 December 2026

- All user-facing dropdowns now use `components/styled-dropdown.tsx`, including catalog filters, booking participant counts, contact topic, and payment method. Backend consumers should continue reading the same named form values (`q`, `when`, `mood`, `travellers`, `type`, `duration`, `sort`, `topic`).
- Bengali language switching now covers the new form/filter labels and tour-card content, with `Noto Sans Bengali` and matching weight/color rules in `app/globals.css`.
- Native `<select>` elements were removed from app/components so the interaction and visual treatment stay consistent with the hero.
- `components/styled-dropdown.tsx` is the shared accessible control: it closes on outside click/Escape, exposes `role="listbox"`, keeps hidden named values for form/API handoff, and translates labels/options through `useLanguage()`.
- Catalog filter field names remain `type`, `duration`, and `sort`; the new presentation layer does not change the backend query contract.
- Bengali typography uses `Noto Sans Bengali` with explicit weight/color rules so headings, controls, and body copy have parity with English. Live browser/device verification is still required after the backend branch is merged.
- Admin and staff navigation now has frontend routes for all dashboard items. Current actions are demo-safe and show the backend endpoint they must call; no production mutation is claimed until role-protected APIs are connected.
- The admin Tours screen now exposes a package/departure creation form with title, destination, duration, starting/adult/child pricing, departure date, capacity, cover image URL/upload, gallery image upload, and description fields. Wire the submit payload to `POST /api/v1/admin/packages` and media to the approved Cloudinary upload flow.
- Staff checkpoint updates now persist in the browser demo store and are read by the admin Tour Status Monitor. Replace the demo store with `GET/PATCH /api/v1/departures/:departureId/checkpoints` for staff and `GET /api/v1/admin/departures/:departureId/checkpoints` for admin monitoring. Checkpoint records should include `id`, `title`, `location`, `scheduledTime`, `status`, and `updatedAt`.
- Checkpoint cards now use fixed status/action sizing and responsive spacing; the staff Add Checkpoint action is intentionally separated below the scheduled-time field to prevent overlap. Chrome hover/click verification remains pending because browser access is unavailable in the current environment.

## Latest backend add-ons — package management and tour monitoring

These additions are part of the current frontend baseline. The screens are intentionally safe to review before the backend is connected: they display the target endpoint and do not claim that a write succeeded.

### Admin package/tour creation

The form at `/admin/tours` collects the following fields:

| Field | Type | Required | Backend expectation |
|---|---|---:|---|
| `title` | string | yes | Public package title |
| `destination` | string | yes | Searchable destination/region |
| `durationDays` | integer | yes | Positive number of days |
| `startingPrice` | decimal | yes | Display/starting BDT price |
| `adultPrice` | decimal | yes | Server-authoritative adult price |
| `childPrice` | decimal | yes | Server-authoritative child price |
| `departureDate` | ISO date | yes | Initial departure date or draft date |
| `capacity` | integer | yes | Positive seat capacity |
| `coverImageUrl` | URL | no | Approved media URL |
| `galleryImages` | array of media | no | Approved gallery URLs after upload |
| `description` | string | no | Localized/CMS-ready description |

Target mutation: `POST /api/v1/admin/packages`. The backend must validate prices, capacity, date, image ownership/type, and the caller's admin role. If a package and its first departure are separate resources, return both identifiers so the frontend can refresh the tours/departures list. Image files should go through the approved Cloudinary signed-upload flow; the frontend must never receive or store Cloudinary secrets.

Suggested request shape:

```json
{
  "title": "Sajek Valley Escape",
  "destination": "Sajek Valley",
  "durationDays": 3,
  "startingPrice": 8500,
  "adultPrice": 8500,
  "childPrice": 6500,
  "departureDate": "2026-12-20",
  "capacity": 20,
  "coverImageUrl": "https://res.cloudinary.com/.../cover.webp",
  "galleryImages": ["https://res.cloudinary.com/.../gallery-1.webp"],
  "description": "A three-day hill escape."
}
```

### Checkpoint lifecycle and monitoring

The staff page writes checkpoints for a selected `departureId`. The admin Tours page reads the same departure's checkpoints and shows total completion, status badges, scheduled times, locations, and the latest update. In production, this shared state must come from the API, not browser `localStorage`.

Checkpoint record:

```json
{
  "id": "cp_123",
  "tourId": "pkg_sajek",
  "departureId": "dep_456",
  "title": "Lunch stop",
  "location": "Comilla",
  "scheduledTime": "13:00",
  "status": "upcoming",
  "updatedAt": "2026-12-09T07:00:00.000Z",
  "updatedBy": "staff_123"
}
```

Allowed checkpoint statuses are `upcoming`, `in_progress`, and `done`. Staff may create checkpoints and transition them to `in_progress` or `done`, then reopen a completed checkpoint when a correction is required. The API must authorize the staff member against the assigned departure, record `updatedBy`, return the updated record, and prevent updates to an unrelated tour. Admin monitoring is read-only in the frontend and must be role-protected.

Required production calls:

- Staff list/create/update: `GET/PATCH /api/v1/departures/:departureId/checkpoints` (use `POST` for creation if the backend separates create from update).
- Admin monitoring: `GET /api/v1/admin/departures/:departureId/checkpoints`.
- Staff incident report: `POST /api/v1/incidents`, including `departureId`, severity, description, and optional media.

The current demo uses the browser key `tour-ostad-checkpoints` only to let the staff and admin screens be reviewed together. Remove that persistence path when real API mode is enabled.

### Verification status

`npm run typecheck`, `npm test`, and `npm run build` pass. The smoke test verifies 34 required files and integration/design contracts, and the build generates the admin/staff routes. Native selects are absent from `app/` and `components/`. Automated Chrome hover/click verification remains open because browser access was unavailable in the local environment.
