# Frontend/Backend Integration Map

## Route map

| Frontend route | UI responsibility | Backend call(s) |
|---|---|---|
| `/` | Hero, search, featured tours, story sections | `GET /api/v1/cms/public/homepage-hero?lang=en`, `GET /api/v1/packages?pageSize=3&lang=...` |
| Public footer (all public routes) | Company name and support contact links | `GET /api/v1/company/contact` |
| `/catalog` | Search, filters, sorting, cards, pagination | `GET /api/v1/packages` |
| `/tours/[slug]` | Package detail, itinerary, departures, booking handoff | `GET /api/v1/packages/:slug`, `GET /api/v1/departures/:id/availability` |
| `/auth/login` | Login and lockout errors | `POST /api/v1/auth/login` |
| `/auth/register` | Registration and duplicate-field errors | `POST /api/v1/auth/register` |
| `/auth/verify` | Verify email token | `POST /api/v1/auth/verify-email` |
| `/auth/reset-password` | Request and verify an email OTP, then reset the password | `POST /api/v1/auth/forgot-password`, `POST /api/v1/auth/verify-password-reset-otp`, `POST /api/v1/auth/reset-password` |
| `/account` | Database-backed profile, booking/payment summary, saved tours, completed bookings | `GET /api/v1/me`, `GET /api/v1/bookings`, `GET /api/v1/payments`, `GET /api/v1/me/saved-tours` |
| `/account/settings` | Traveller profile, travel preferences, photo, password | `GET/PATCH /api/v1/me`, `POST /api/v1/me/change-password` |
| `/account/tours`, `/account/saved` | Live tour catalog and saved-tour sync | `GET /api/v1/packages?pageSize=100`, `GET/PATCH /api/v1/me/saved-tours` |
| `/admin/profile` | Administrator identity, avatar, and password | `GET/PATCH /api/v1/me` (Admin profile changes require the current password), `POST /api/v1/me/change-password` |
| `/bookings` | Full customer booking history | `GET /api/v1/bookings` |
| `/guest-lookup` | Guest booking lookup form | `POST /api/v1/bookings/guest-lookup` |
| `/checkout/[bookingId]` | Hold summary, payment choice, retry | `POST /api/v1/bookings/holds`, `POST /api/v1/payments/init` |
| `/payment/[paymentId]` | Manual fallback and payment status | `GET /api/v1/payments/:id`, `POST /api/v1/payments/manual`, `POST /api/v1/payments/:id/retry` |
| `/admin` | Live booking, revenue, departure, incident, and task dashboard | `GET /api/v1/admin/dashboard` |
| `/admin/bookings` | Latest bookings, payment status, audited approval/rejection/cancellation | `GET /api/v1/admin/bookings`, `POST /api/v1/admin/bookings/:id/{approve,reject,cancel}` |
| `/admin/tours` | Package/departure list and management | `GET/POST /api/v1/admin/packages`, `/api/v1/admin/departures` |
| `/admin/participants` | Participant manifest, arrival status, booking cancellation, CSV export | `GET/PATCH /api/v1/admin/participants`, `POST /api/v1/admin/bookings/:id/cancel` |
| `/admin/custom-tours` | Customer custom-tour requests, status, internal notes | `GET/PATCH /api/v1/admin/custom-tours` |
| `/admin/contact-inquiries` | Contact inbox, status, internal notes | `GET/PATCH /api/v1/admin/contact-inquiries` |
| `/admin/notifications` | Database-backed notification delivery log and retry | `GET /api/v1/admin/notifications`, `POST /api/v1/admin/notifications/:id/retry` |
| `/admin/cms` | Homepage visual editor | `GET/POST /api/v1/admin/cms`, `PATCH /api/v1/admin/cms/:slug`, public reads through `/api/v1/cms/public/:slug` |
| `/admin/staff` | Staff list, invitations, roles/status, and per-departure assignments | `GET/POST /api/v1/admin/staff`, `PATCH /api/v1/admin/staff/:id`, `GET /api/v1/admin/staff/:id/assignments`, `POST/DELETE /api/v1/admin/departures/:id/assignments` |
| `/admin/reports` | Verified receipts, processed refunds, bookings, upcoming seat utilization, CSV export | `GET /api/v1/admin/dashboard?months=...` |
| `/admin/settings` | SSLCommerz, email, workspace credentials, and company defaults; each settings save requires the current Admin password | `/api/v1/admin/settings/{sslcommerz,email,workspace-keys,company}` |
| `/admin/history` | Tour archive derived from completed/cancelled departures and verified records | `GET /api/v1/admin/history` |
| `/staff` | Live assigned departures, task/manifest/checkpoint progress | `GET /api/v1/staff/my-departures`, `/api/v1/tasks`, `/api/v1/departures/:id/manifest`, `/api/v1/departures/:id/checkpoints` |
| `/staff/checklist` | Assignment-scoped task statuses | `GET /api/v1/tasks?departureId=...`, `PATCH /api/v1/tasks/:taskId` |
| `/staff/manifest` | Guest arrival tracking for assigned departures | `GET /api/v1/staff/my-departures`, `/api/v1/departures/:departureId/manifest`, `POST /api/v1/departures/:departureId/attendance` |
| `/staff/itinerary` | Database itinerary for assigned departures | `GET /api/v1/staff/my-departures/:departureId/itinerary` |
| `/staff/checkpoints` | Departure checkpoint updates | `GET/POST/PATCH /api/v1/departures/:id/checkpoints` |
| `/staff/incidents` | Staff incident report form | `POST /api/v1/incidents` |
| `/staff/notifications` | In-app notifications and persisted read state | `GET/PATCH /api/v1/staff/notifications` |
| `/staff/profile` | Account name, mobile, city, emergency contact, and preferred language sync; workspace preferences remain device-local | `GET/PATCH /api/v1/me` |
| `/contact` | Validated contact form and confirmation | `POST /api/v1/contact`; saves to MongoDB and is managed from `/admin/contact-inquiries` |
| `/custom-tour` | Custom itinerary request form | `POST /api/v1/custom-tours`; live errors do not create local success records |
| `/faq`, `/terms`, `/about` | CMS/static content and traveller stories | `GET /api/v1/cms/public/:slug`, `GET /api/v1/traveller-stories` |

### Password reset

The reset page requests a six-digit code with `POST /api/v1/auth/forgot-password` and `{ "email": "..." }`. The API returns the same accepted response whether or not an active account uses that address. A valid code is emailed, expires after 10 minutes, and can be verified once using `POST /api/v1/auth/verify-password-reset-otp` with `{ "email": "...", "code": "123456" }`. Verification returns a short-lived reset token; keep it in memory and submit it with the new password to `POST /api/v1/auth/reset-password`. The legacy reset-token URL remains supported.

## Client boundary

Use `lib/api-client.ts` for shared typed frontend API calls. It is responsible for:

- Prefixing `/api/v1`.
- Sending session credentials.
- Setting JSON headers for JSON requests and preserving multipart boundaries for uploads.
- Adding `Idempotency-Key` when a caller supplies one for a state-changing request.
- Parsing the shared error envelope.
- Unwrapping `data` from successful responses.

Some feature-specific requests use `fetch` directly: public traveller stories,
admin dashboard requests that use a Bearer access key, and the legacy
workspace-key incident form in mock mode. These calls still use `/api/v1` and
must follow the same server-side authorization and response contracts. Screens
are responsible for refreshing their own data after mutations.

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
  "meta": { "correlationId": "req_123" }
}
```

Shared error envelope:

```json
{
  "error": {
    "code": "VALIDATION_ERROR",
    "message": "The request is invalid.",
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
- Admin and staff navigation has routes for all dashboard items, but route presence does not imply database persistence. See the persistence status below; mock data is enabled only with `NEXT_PUBLIC_USE_MOCK_API=true` in non-production.
- The live admin Tours form collects package, pricing, departure, day-by-day itinerary, and image details. `POST /api/v1/admin/media` signs image uploads server-side and saves approved metadata to MongoDB; `POST /api/v1/admin/packages` saves the package, departure, and itinerary together.
- Admin Tours API requests retry once after refreshing an expired access session. If the refresh session is also expired or revoked, sign in again before continuing.
- Staff checkpoint updates use the departure checkpoint APIs in live mode and the browser demo store only when mock mode is enabled. The admin Tour Status Monitor reads the matching departure's records from the admin checkpoint API.
- Checkpoint cards now use fixed status/action sizing and responsive spacing; the staff Add Checkpoint action is intentionally separated below the scheduled-time field to prevent overlap. Chrome hover/click verification remains pending because browser access is unavailable in the current environment.

## Latest backend add-ons — package management and tour monitoring

These additions are part of the current frontend baseline and use the MongoDB-backed API in live mode.

### Admin package/tour creation

The form at `/admin/tours` collects the following fields:

| Field | Type | Required | Backend expectation |
|---|---|---:|---|
| `title`, `slug`, `destination`, `meetingPoint` | strings | yes | Required lengths and unique lowercase URL slug |
| `description` | string | yes | 20–30,000 characters and at most 500 words |
| `tag` | string | no | Optional guest-facing badge; falls back to a label based on difficulty |
| `difficulty` | enum | yes | `easy`, `moderate`, or `challenging` |
| `durationDays` | integer | yes | 1–90; displayed nights are `durationDays - 1` |
| `departureDate`, `endDate` | ISO dates | yes | Start must not be in the past; inclusive date span must equal trip days |
| `capacity` | integer | yes | 1–10,000 seats |
| `startingPrice`, `adultPrice`, `childPrice`, `infantPrice` | BDT integers | yes | Non-negative safe integers |
| `inclusions`, `exclusions` | one item per line | no | Up to 100 entries of at most 240 characters each |
| `itinerary` | one event object per day | yes | Each day has a title, 10–30,000-character event description (maximum 500 words), optional location, and optional timed schedule |
| `itinerary[].slots` | time, day-part, activity | no | Up to 24 slots per day; 24-hour time; activity limited to 500 words |
| `coverMediaId`, `galleryMediaIds` | approved media IDs | optional | Uploaded images must belong to the admin and be public Cloudinary images |

Image files are uploaded as `multipart/form-data` to `POST /api/v1/admin/media`. The server validates JPEG/PNG/WebP/AVIF, a 5 MB limit, and 3–160 characters of alt text; it signs the Cloudinary request and stores approved media metadata in MongoDB. Configure `CLOUDINARY_CLOUD_NAME`, `CLOUDINARY_API_KEY`, and `CLOUDINARY_API_SECRET` server-side. If Cloudinary is missing or the upload fails, the form reports the error and does not substitute a stock photo; configure Cloudinary and retry.

The form submits `POST /api/v1/admin/packages`; package, initial departure, price tiers, and itinerary days (including timed schedule slots) are committed in the same MongoDB transaction. The server repeats validation and checks media ownership, image approval, date ordering, and the admin role. After saving, the admin can publish the draft; the UI publishes its departure first, then the package, so only published packages enter the public catalog.

Suggested request shape:

```json
{
  "title": "Sajek Valley Escape",
  "slug": "sajek-valley-escape",
  "destination": "Sajek Valley",
  "meetingPoint": "Dhanmondi, Dhaka",
  "difficulty": "easy",
  "tag": "Cloud escape",
  "durationDays": 3,
  "startingPrice": 8500,
  "description": "A three-day hill escape with guided walks and local meals.",
  "inclusions": ["Transport from Dhaka", "Accommodation", "Breakfast and dinner"],
  "exclusions": ["Personal shopping", "Travel insurance"],
  "coverMediaId": null,
  "galleryMediaIds": [],
  "itinerary": [
    { "title": "Arrival and orientation", "body": "Meet your guide and review the trip plan.", "location": "Sajek", "slots": [{ "time": "08:30", "window": "Morning", "activity": "Breakfast and a guided walk." }] },
    { "title": "Hill trails", "body": "Visit local viewpoints and walk with a local guide.", "location": "Sajek" },
    { "title": "Breakfast and return", "body": "Have breakfast, then travel back to Dhaka.", "location": "Sajek" }
  ],
  "departure": {
    "startDate": "2027-01-10",
    "endDate": "2027-01-12",
    "meetingPoint": "Dhanmondi, Dhaka",
    "capacity": 20,
    "prices": { "adult": 8500, "child": 6500, "infant": 0 }
  }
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

### Persistence status

The authenticated account profile, traveller preferences, avatar, and password-change timestamp are stored on the MongoDB user record through `/api/v1/me`. The login email is read-only here because changing it requires a verified email-change flow. Two-factor sign-in is not enabled; the profile page does not present a non-functional toggle. Account bookings and payments are fetched only for the signed-in customer. Saved package slugs are persisted on that customer's MongoDB document and synchronized across devices.

Admin overview, bookings, participants, custom-tour requests, contact inquiries, notification delivery logs, reports, profile, package/departure management, staff, checkpoints, protected payment/email/workspace settings, company defaults, and tour history use MongoDB-backed APIs in live mode. The customer account panel loads profile, bookings, payment records, published tours, and saved tours from authenticated APIs; profile/preferences, password changes, and saved-tour mutations are written to MongoDB. Public footer company name and support contacts are read from `GET /api/v1/company/contact`, which exposes only those public fields and bypasses response caching. The contact inbox is available at `/admin/contact-inquiries`; live custom-tour submissions require server confirmation. Hero images use the authenticated Cloudinary media endpoint. Staff device/workspace preferences and some demo-only data remain browser-local and are not cross-device synchronized. Demo mode intentionally uses browser storage when `NEXT_PUBLIC_USE_MOCK_API=true` outside production.
