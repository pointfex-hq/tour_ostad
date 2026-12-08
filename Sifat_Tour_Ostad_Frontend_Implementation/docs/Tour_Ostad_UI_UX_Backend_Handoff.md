# Tour Ostad - UI/UX and Backend Handoff

Version: 1.3 — implementation cross-check: 09 December 2026  
Frontend owner: Sifat  
Project: Tour Ostad, Bangladesh tour booking and management platform  
Stack: React 19, Next.js App Router, Node.js LTS, MongoDB, Cloudinary, SSLCommerz

This document connects the accepted UI/UX direction and Sifat's current Next.js implementation with the backend contract needed for the main project. The approved SRS remains the source of truth for business rules. Items marked TBD require PM/client confirmation.

## 1. Product scope

Tour Ostad is a public tour-discovery and booking website with customer accounts, payments, refunds, notifications, admin operations, CMS, staff/guide tools, participant management, reports, reviews, coupons, and audit history.

The backend must support:

- Published Bangladesh tour packages, departures, itineraries, prices, media, and live availability.
- Search, filters, sorting, pagination, package details, FAQs, terms, contact, about, and reviews.
- Customer registration, email verification, login, logout, password reset, profile, booking history, and guest lookup.
- Atomic seat holds with a 15-minute expiry and no overbooking.
- Full, advance, and balance payments through SSLCommerz.
- Configurable manual bKash/Nagad/Rocket fallback with unique TrxID verification.
- Booking confirmation, cancellation, refund preview, admin refund processing, receipts, invoices, and notifications.
- Admin package, departure, booking, payment, refund, customer, CMS, media, inquiry, and report management.
- Staff/guide assignments, manifests, attendance, checkpoints, incidents, and internal tasks.

## 2. UI/UX surface

The current visual prototype is in UI UX design/. It is a buildless HTML/CSS/JavaScript prototype for review. It must be migrated into the production Next.js application.

### Visual system

- Brand: Tour Ostad.
- Palette: teal/turquoise primary, sky blue secondary, cloud white, dark ink, amber highlight, red for urgent/destructive actions.
- Typography: rounded expressive display headings with clean sans-serif body text.
- UI: generous whitespace, rounded cards, soft shadows, image-led discovery, friendly travel language.
- Currency: BDT with thousands separators.
- Timezone: Asia/Dhaka.
- Languages: English and Bengali are supported in the current frontend through `components/language-provider.tsx`; final CMS/backend copy remains a shared responsibility.
- Responsive target: 360px mobile through desktop.

### UI views and backend dependencies

| View | Main content | Backend data |
|---|---|---|
| home | Hero, search, featured tours, offers, testimonials, gallery | Published CMS, packages, departures, offers |
| catalog | Cards, search, filters, sorting, pagination | Published packages and live availability |
| detail | Gallery, itinerary, inclusions, exclusions, FAQs, terms, departures | Package, itinerary, prices, reviews, availability |
| booking | Participants, contact, coupon, review, seat timer | Seat hold, booking, price calculation, coupon |
| payment-status | Pending/verified/failed/retry states | Authoritative payment and booking status |
| account | Profile, bookings, notifications | Current user, bookings, receipts |
| guest-lookup | Reference/email lookup | Secure guest lookup token |
| login/register/reset | Authentication flows | Session, verification, reset-token APIs |
| about/contact/faq/terms | Brand and support content | CMS and inquiry APIs |
| admin | Metrics, alerts, bookings, payments, departures | Admin dashboard and management APIs |
| staff | Assigned tours, manifest, checkpoints, incidents | Assignment-scoped staff APIs |

## 3. Production Next.js structure

~~~text
src/
  app/
    (public)/page.tsx
    (public)/packages/page.tsx
    (public)/packages/[slug]/page.tsx
    (public)/about/page.tsx
    (public)/contact/page.tsx
    (public)/faq/page.tsx
    (public)/terms/page.tsx
    (auth)/login/page.tsx
    (auth)/register/page.tsx
    (auth)/verify/page.tsx
    (auth)/reset-password/page.tsx
    (customer)/account/page.tsx
    (customer)/bookings/page.tsx
    (customer)/bookings/[reference]/page.tsx
    (customer)/checkout/[bookingId]/page.tsx
    (customer)/payments/[paymentId]/page.tsx
    (dashboard)/admin/page.tsx
    (dashboard)/staff/page.tsx
    api/v1/
  components/
  lib/db/
  lib/services/
  lib/adapters/
  lib/auth/
  lib/validation/
  messages/en.json
  messages/bn.json
~~~

Public pages should use SSR/ISR for SEO. Booking, payment, admin, and staff surfaces use server-authorized client interactions.

## 4. API conventions

Base path:

~~~text
/api/v1
~~~

Normal application APIs use JSON. SSLCommerz IPN/callback routes accept the gateway's form-encoded payload.

Successful response:

~~~json
{
  "data": {},
  "meta": {
    "requestId": "req_8f3a",
    "timestamp": "2026-12-08T12:00:00.000Z"
  }
}
~~~

List response adds page, pageSize, total, and totalPages to meta.

Error response:

~~~json
{
  "error": {
    "code": "INSUFFICIENT_SEATS",
    "message": "Only 2 seats remain for this departure.",
    "fields": { "participants": "Reduce the count to 2 or fewer." },
    "correlationId": "req_8f3a"
  }
}
~~~

HTTP rules:

| Status | Use |
|---:|---|
| 400 | Malformed request |
| 401 | Missing or expired session |
| 403 | Role, ownership, or assignment failure |
| 404 | Missing/non-public resource |
| 409 | Seat conflict, duplicate TrxID, coupon conflict |
| 422 | Validation failure |
| 429 | Rate limit exceeded |
| 5xx | Safe integration/service failure |

Security rules:

- Use an HTTP-only, Secure, SameSite=Lax session cookie and CSRF protection on mutations.
- Validate every request with Zod before calling services.
- Enforce requireAuth, requireRole, ownership, and departure-assignment checks in the API.
- Rate-limit auth, inquiry, guest lookup, booking, uploads, and payment initiation.
- Accept Idempotency-Key for booking, payment, manual payment, refund, and webhook/IPN mutations.
- Never expose stack traces, secrets, passwords, card data, CVV, PIN, OTP, or another user's data.

## 5. Public/catalog API

### GET /api/v1/home

Returns the homepage payload:

~~~json
{
  "hero": {},
  "featuredPackages": [],
  "upcomingDepartures": [],
  "activeOffers": [],
  "testimonials": [],
  "whyChooseUs": [],
  "galleryPreview": []
}
~~~

Query: lang=en|bn.

### GET /api/v1/packages

Query parameters:

~~~text
q, destination, minPrice, maxPrice
durationMin, durationMax
departureFrom, departureTo
difficulty=easy|moderate|challenging
sort=recommended|price_asc|price_desc|departure_asc|newest
page, pageSize, lang
~~~

Return only published, non-archived packages:

~~~json
{
  "id": "pkg_123",
  "slug": "sajek-slow-high",
  "title": "Sajek, Slow & High",
  "shortDescription": "...",
  "destination": "Sajek",
  "durationDays": 3,
  "difficulty": "easy",
  "startingPrice": { "amount": 8900, "currency": "BDT" },
  "nextDeparture": "2026-12-18",
  "availability": { "status": "limited", "seatsLeft": 2 },
  "coverImage": { "url": "...", "alt": "..." },
  "tag": "Most loved"
}
~~~

Availability values: available, limited, sold_out, not_open.

### GET /api/v1/packages/:slug

Returns the complete package: description, gallery/video, ordered itinerary, inclusions, exclusions, FAQs, terms, cancellation policy, price tiers, departures, current availability, reviews, and average rating.

### GET /api/v1/departures/:departureId/availability

~~~json
{
  "departureId": "dep_123",
  "capacity": 12,
  "confirmedSeats": 8,
  "heldSeats": 2,
  "availableSeats": 2,
  "status": "limited",
  "priceTiers": { "adult": 8900, "child": 6900, "infant": 0 },
  "holdMinutes": 15
}
~~~

Availability must be derived from capacity - confirmedSeats - activeHeldSeats. Do not trust a browser counter.

## 6. Auth and customer API

~~~text
POST /api/v1/auth/register
POST /api/v1/auth/login
POST /api/v1/auth/logout
POST /api/v1/auth/verify-email
POST /api/v1/auth/forgot-password
POST /api/v1/auth/reset-password
GET  /api/v1/me
PATCH /api/v1/me
POST /api/v1/me/change-password
~~~

Registration fields: name, email, mobile, password, preferredLanguage.

Requirements:

- Unique email and mobile.
- Password hash using bcrypt/Argon2.
- Single-use, time-limited email verification and password reset tokens.
- Lock login after five failed attempts in 15 minutes.
- Forgot-password must not reveal whether an email exists.
- Revoke or rotate sessions after sensitive account changes.

## 7. Booking API

Booking states:

~~~text
Pending -> Confirmed -> Completed
Pending -> Cancelled
Pending -> Rejected
Confirmed -> Cancelled
Confirmed -> Completed
~~~

Every transition appends actor, timestamp, previous state, new state, and reason.

### POST /api/v1/bookings/holds

Creates a booking draft and 15-minute seat hold atomically.

Request:

~~~json
{
  "departureId": "dep_123",
  "participants": { "adult": 2, "child": 1, "infant": 0 },
  "contact": {
    "name": "Sifat Rahman",
    "email": "sifat@example.com",
    "mobile": "+8801712345678"
  },
  "participantDetails": [
    {
      "name": "Sifat Rahman",
      "type": "adult",
      "mobile": "+8801712345678",
      "emergencyContact": { "name": "...", "mobile": "..." }
    }
  ]
}
~~~

Response:

~~~json
{
  "bookingId": "bkg_123",
  "reference": "TO-2618",
  "status": "Pending",
  "hold": {
    "expiresAt": "2026-12-08T12:15:00.000Z",
    "secondsRemaining": 900
  },
  "price": {
    "subtotal": 26700,
    "discount": 0,
    "serviceFee": 0,
    "total": 26700,
    "currency": "BDT"
  }
}
~~~

Backend requirements:

- Use a MongoDB transaction.
- Calculate availability inside the transaction.
- Create hold and booking in the same transaction.
- Return 409 INSUFFICIENT_SEATS when the race is lost.
- Add a TTL index on expiresAt.
- Release holds on expiry or cancellation.

Other booking routes:

~~~text
POST /api/v1/bookings/:bookingId/coupon
POST /api/v1/bookings/:bookingId/confirm-details
GET  /api/v1/bookings/:bookingId
GET  /api/v1/bookings
POST /api/v1/bookings/:bookingId/cancel
POST /api/v1/bookings/guest-lookup
POST /api/v1/bookings/:bookingId/refund-preview
~~~

Coupon validation must be server-side and repeated at confirmation. Guest lookup requires reference plus email, is rate-limited, and returns a short-lived signed lookup token.

## 8. Payment and SSLCommerz API

Payment states:

~~~text
Pending | PendingVerification | Verified | Rejected | Failed | Refunded
~~~

### POST /api/v1/payments/init

Request:

~~~json
{ "bookingId": "bkg_123", "paymentType": "Full" }
~~~

Response:

~~~json
{
  "paymentId": "pay_123",
  "tranId": "TO-2618-FULL-001",
  "amount": 26700,
  "currency": "BDT",
  "gatewayUrl": "https://sandbox.sslcommerz.com/..."
}
~~~

The server computes the amount, persists a unique tranId, and redirects the customer to SSLCommerz Hosted Checkout. Never accept amount or payment success from the browser.

Manual fallback routes:

~~~text
POST /api/v1/payments/manual
GET  /api/v1/payments/:paymentId
POST /api/v1/payments/:paymentId/retry
GET  /api/v1/payments/:paymentId/receipt
GET  /api/v1/bookings/:bookingId/invoice
~~~

Manual request fields: bookingId, paymentType, method, senderMobile, tranId, amount, optional proofMediaId. TrxID must be unique; status starts as PendingVerification.

SSLCommerz routes:

~~~text
POST /api/v1/payments/ssl/ipn
POST /api/v1/payments/ssl/success
POST /api/v1/payments/ssl/fail
POST /api/v1/payments/ssl/cancel
~~~

IPN is authoritative:

1. Verify verify_sign.
2. Validate val_id using the SSLCommerz Order Validation API.
3. Compare tran_id, amount, currency, and stored payment.
4. Map risk level 1 to PendingVerification.
5. Apply the verified transition idempotently.
6. Confirm booking only after verified payment.
7. Generate receipt/invoice and queue notifications.

Browser return routes only display the latest server state. They must never write Verified.

Refund routes:

~~~text
GET  /api/v1/refunds
POST /api/v1/refunds
POST /api/v1/refunds/:refundId/approve
POST /api/v1/refunds/:refundId/process
~~~

Refund processing must use a unique gateway/manual reference, prevent duplicates, and audit amount, actor, reason, and outcome.

## 9. Notifications, inquiries, reviews, and promotions

~~~text
GET  /api/v1/notifications
POST /api/v1/notifications/:notificationId/read
POST /api/v1/notifications/read-all
GET  /api/v1/notifications/preferences
PATCH /api/v1/notifications/preferences

POST  /api/v1/inquiries
GET   /api/v1/admin/inquiries
PATCH /api/v1/admin/inquiries/:inquiryId
POST  /api/v1/admin/inquiries/:inquiryId/notes

GET   /api/v1/packages/:packageId/reviews
POST  /api/v1/bookings/:bookingId/review
GET   /api/v1/admin/reviews
PATCH /api/v1/admin/reviews/:reviewId/moderation
POST  /api/v1/admin/reviews/:reviewId/respond

GET   /api/v1/offers/active
POST  /api/v1/bookings/:bookingId/coupon
GET   /api/v1/admin/coupons
POST  /api/v1/admin/coupons
PATCH /api/v1/admin/coupons/:couponId
~~~

Notification events: booking submitted/confirmed/rejected, payment success/failure/pending, cancellation, refund, schedule change, departure cancellation, and 3-day/1-day reminders. Provider choice is TBD; keep the adapter interface stable.

Only eligible completed-booking customers may review. Coupon validity, dates, usage, minimum amount, and discount must be checked again at confirmation.

## 10. Admin and CMS APIs

~~~text
GET    /api/v1/admin/packages
POST   /api/v1/admin/packages
GET    /api/v1/admin/packages/:packageId
PATCH  /api/v1/admin/packages/:packageId
POST   /api/v1/admin/packages/:packageId/publish
POST   /api/v1/admin/packages/:packageId/archive
POST   /api/v1/admin/packages/:packageId/itinerary
GET    /api/v1/admin/departures
POST   /api/v1/admin/packages/:packageId/departures
PATCH  /api/v1/admin/departures/:departureId
POST   /api/v1/admin/departures/:departureId/publish
POST   /api/v1/admin/departures/:departureId/cancel

GET  /api/v1/admin/bookings
GET  /api/v1/admin/bookings/:bookingId
POST /api/v1/admin/bookings/:bookingId/approve
POST /api/v1/admin/bookings/:bookingId/reject
POST /api/v1/admin/bookings/:bookingId/cancel
GET  /api/v1/admin/payments
POST /api/v1/admin/payments/:paymentId/verify
POST /api/v1/admin/payments/:paymentId/reject
GET  /api/v1/admin/customers
GET  /api/v1/admin/customers/:customerId
POST /api/v1/admin/customers/:customerId/block
POST /api/v1/admin/customers/:customerId/unblock

GET    /api/v1/cms/public/:slug
GET    /api/v1/admin/cms/content
POST   /api/v1/admin/cms/content
PATCH  /api/v1/admin/cms/content/:contentId
POST   /api/v1/admin/cms/content/:contentId/publish
GET    /api/v1/admin/media
POST   /api/v1/uploads/sign
POST   /api/v1/admin/media
DELETE /api/v1/admin/media/:mediaId
GET    /api/v1/media/unsplash
~~~

Package publish validation requires a title, description, price tier, itinerary, and approved departure. Packages with bookings are archive-only.

Departure lifecycle:

~~~text
Draft -> Published -> Scheduled -> InProgress -> Completed
                              \-> Cancelled
~~~

Cloudinary is the only file store. MongoDB stores metadata. Public package media uses optimized CDN delivery. Payment proofs, incident photos, and participant documents use private visibility and short-lived signed URLs.

## 11. Staff, participant, and operations APIs

~~~text
GET    /api/v1/staff/me
GET    /api/v1/staff/my-departures
GET    /api/v1/admin/staff
POST   /api/v1/admin/staff
PATCH  /api/v1/admin/staff/:staffId
POST   /api/v1/admin/departures/:departureId/assignments
DELETE /api/v1/admin/departures/:departureId/assignments/:assignmentId
GET    /api/v1/departures/:departureId/manifest
PATCH  /api/v1/participants/:participantId
POST   /api/v1/departures/:departureId/allocations
POST   /api/v1/departures/:departureId/attendance
GET    /api/v1/tasks
POST   /api/v1/tasks
PATCH  /api/v1/tasks/:taskId
GET    /api/v1/incidents
POST   /api/v1/incidents
PATCH  /api/v1/incidents/:incidentId
POST   /api/v1/incidents/:incidentId/escalate
POST   /api/v1/incidents/:incidentId/resolve
GET    /api/v1/departures/:departureId/progress
POST   /api/v1/departures/:departureId/checkpoints/:checkpointId
GET    /api/v1/admin/operations/live
~~~

Guides/staff must pass departure-assignment checks. NID/passport, emergency contact, and other sensitive participant data require encrypted storage, masked display, and minimum-necessary role access.

## 12. Reports API

~~~text
GET  /api/v1/admin/reports/bookings
GET  /api/v1/admin/reports/revenue
GET  /api/v1/admin/reports/packages
GET  /api/v1/admin/reports/operations
POST /api/v1/admin/report-exports
GET  /api/v1/admin/report-exports/:exportId
~~~

Exports: PDF and XLSX. Long exports may use Queued, Processing, Ready, and Failed job states.

## 13. MongoDB collections and indexes

| Domain | Collections |
|---|---|
| Identity | useraccounts, roles, userroles, authtokens |
| Catalog | tourpackages, itinerarymilestones, departures, pricetiers |
| Booking | bookings, bookinglines, seatholds, cancellationrequests, couponredemptions |
| Finance | payments, refunds, invoices, receipts, staffdisbursals, tourexpenses |
| Operations | participants, participantsensitive, allocations, attendances, tasks, incidents, announcements |
| Content | contentitems, mediaassets, reviews, offers, inquiries, notifications, notificationtemplates |
| Audit/reporting | auditevents, reportexports |

Required indexes:

- Unique user email/mobile.
- Unique booking reference.
- Unique payment tranId.
- TTL index on seatholds.expiresAt.
- Package/status/date compound index for public catalog.
- Unique coupon redemption per coupon and booking.
- Audit target and created-at index.

Use Decimal128 or integer minor units consistently. Do not use floating-point money arithmetic.

## 14. Frontend integration rules

Every async action needs a loading state, empty state, safe error state, and success state. Loading should appear within 300 ms. Sold-out/limited states must not rely on color alone.

- Public pages: SSR/ISR; revalidate content every 60-300 seconds.
- Availability and totals: revalidate at hold/booking time.
- Dashboards: client fetching with TanStack Query or equivalent.
- All calls use one API client that attaches credentials, CSRF token, JSON headers, idempotency keys, and normalized errors.
- Dates display as DD Mon YYYY; times use 12-hour Asia/Dhaka; money uses BDT formatting.
- User-facing strings belong in messages/en.json and messages/bn.json.

Recommended client helper:

~~~ts
export async function apiFetch<T>(
  path: string,
  options?: RequestInit & { idempotencyKey?: string }
): Promise<T> {
  // credentials, CSRF, JSON headers, error envelope,
  // idempotency key, and response parsing live here.
}
~~~

## 15. Booking/payment sequence

~~~text
1. Customer opens package detail.
2. Frontend loads departures and live availability.
3. Customer chooses departure and participant counts.
4. POST /bookings/holds creates booking + 15-minute hold atomically.
5. Frontend counts down from server expiresAt.
6. Coupon is validated by the backend.
7. Frontend displays server-returned price breakdown.
8. POST /payments/init creates a unique payment attempt.
9. Customer pays on SSLCommerz Hosted Checkout.
10. SSLCommerz IPN is verified and validated server-side.
11. Browser return page refetches authoritative payment state.
12. Verified payment confirms booking and exposes receipt/invoice.
13. Failed/expired payment releases the hold and allows retry with a new tranId.
~~~

The browser must never confirm a payment or calculate authoritative availability.

## 16. Environment variables

~~~text
APP_BASE_URL
MONGODB_URI
AUTH_SECRET
SSLCZ_STORE_ID
SSLCZ_STORE_PASSWORD
SSLCZ_IS_SANDBOX
CLOUDINARY_CLOUD_NAME
CLOUDINARY_API_KEY
CLOUDINARY_API_SECRET
UNSPLASH_ACCESS_KEY
NOTIFY_EMAIL_*
NOTIFY_SMS_*
NOTIFY_WHATSAPP_*
~~~

Keep secrets in .env.local or the deployment secret store. Never use NEXT_PUBLIC_* for secrets. Separate dev, staging, and production databases, Cloudinary folders, gateway credentials, and callbacks.

## 17. Recommended backend build order

1. Next.js structure, TypeScript, environment validation, MongoDB connection, shared errors.
2. Sessions, roles, email verification, password reset, and protected-route helpers.
3. Packages, itinerary, departures, price tiers, public catalog, and CMS reads.
4. Atomic seat holds and booking creation.
5. Booking detail, guest lookup, cancellation eligibility, and refund preview.
6. SSLCommerz initiation, IPN validation, browser return pages, and idempotent status changes.
7. Manual payment fallback, admin verification, receipts, invoices, and notifications.
8. Admin package, departure, booking, payment, refund, customer, CMS, and media tools.
9. Staff assignments, manifest, attendance, checkpoints, incidents, and tasks.
10. Reviews, coupons, offers, reports, exports, security tests, race tests, and E2E tests.

## 18. Acceptance checklist

### Catalog

- Draft/archived packages never appear publicly.
- Combined filters return only matching packages.
- Details show ordered itinerary and departure-specific pricing.
- Availability is server-derived and current.
- Loading, empty, error, and sold-out states are usable.

### Booking

- Logged-in and guest booking work.
- Concurrent last-seat requests cannot overbook.
- Hold expiry is enforced server-side.
- Submission after expiry is rejected.
- Invalid coupon preserves standard price.
- Booking reference is unique and lookup is rate-limited.

### Payment

- Amount is calculated from database records.
- Duplicate IPNs do not duplicate confirmation or receipts.
- Forged redirects cannot verify payments.
- Amount/currency mismatches remain unverified and are audited.
- Retry uses a new transaction ID.
- Manual TrxID duplicates are rejected.

### Security

- Every protected API enforces role/ownership/assignment server-side.
- Sensitive participant data is encrypted and masked.
- Private media uses signed URLs.
- Audit logs are append-only.
- No payment secrets or card data are logged.

## 19. Open decisions

- SSLCommerz live credentials and merchant onboarding.
- Email, SMS, and WhatsApp providers.
- Hosting and production ownership.
- Encryption approach for NID/passport/emergency fields.
- Whether live GPS tracking is in the release.
- Whether gateway refunds are enabled or manual payout is required.
- Final cancellation/refund windows and percentages.
- Final approval mode per package/departure.
- Bengali translations and final CMS copy.
- Final definitions for net operating result and staff compensation reports.

## 20. Source references

This handoff is aligned with:

- Tour_Ostad_SRS.pdf
- Technical Documentation .pdf
- FeatureList.pdf
- Tour_Ostad_Master_Plan.xlsx
- Sifat_Tour_Ostad_Task_Plan.md
- Current prototype in UI UX design/

If this document conflicts with an approved SRS rule, follow the approved SRS and update this handoff before implementation.

## 21. Sifat task traceability

This table maps the Master Plan assignments to this handoff and to the current prototype. `Covered` means the handoff contains the relevant design/API/implementation guidance. `Partial` means the visual concept exists, but the production flow or final state still needs to be implemented in Next.js. `Not visual` means it is a documentation, coordination, or testing responsibility rather than a UI page.

### SRS/documentation assignments

| Master Plan task | Covered in this handoff | Current prototype status |
|---|---|---|
| SF-01 Customer Account & Profile | Auth/customer API, account view, guest lookup, profile, bookings | Partial: visual account/login/register views exist; real auth and verification are not implemented |
| SF-02 Tour Package & Schedule | Catalog, package, itinerary, departure, lifecycle, admin APIs | Partial: public catalog/detail visuals exist; admin CRUD is a dashboard concept |
| SF-03 Booking Management | Booking states, seat holds, participant payload, cancellation, booking APIs | Partial: booking modal demonstrates the interaction; production multi-step booking is still required |
| SF-04 Payment, Invoice & Refund | Payment states, SSLCommerz, manual fallback, receipts, invoices, refunds | Partial: payment states are documented; real gateway and refund integration are not in the prototype |
| SF-05 Notifications & Communication | Notification routes, event list, preferences, provider boundary | Partial: notification bell/list is specified; provider integration is pending |
| SF-06 Business Rules | Seat, hold, coupon, payment, refund, lifecycle, and security rules throughout this file | Covered as engineering guidance; final TBD values still need PM/client approval |
| SF-07 Activity/sequence diagrams | Booking/payment sequence in this file | Covered as text sequence; formal UML diagrams remain a separate deliverable if required by the PM |
| SF-08 State-machine diagrams | Booking and departure state lists in this file | Covered as text state flows; formal diagram export remains optional |
| SF-09 Acceptance criteria | Acceptance checklist, booking/payment/security checks, and test mapping below | Covered as implementation/test guidance |

### Frontend implementation assignments

> Status note: this original traceability table preserves the Master Plan's implementation sequence. For the current file-by-file state after the latest UI QA pass, use section 23 below; its status/evidence rows are authoritative.

| Master Plan task | Handoff location | Current prototype status |
|---|---|---|
| SF-01 Next.js app setup | `Sifat_Tour_Ostad_Frontend_Implementation/app/`, `components/`, `lib/`, `package.json`, `.nvmrc`, and build output | Implemented locally: Next.js App Router baseline exists; preserve it during backend merge |
| SF-02 API client wrapper | API conventions; frontend integration rules; apiFetch example | Not implemented: must be built in the main Next.js app |
| SF-03 Auth store/protected routes | Auth API; security rules; route structure | Partial: login/account views exist; real store, guards, session refresh, and 404 remain |
| SF-04 Registration | Auth API and registration field contract | Partial: registration view exists; real validation and duplicate errors remain |
| SF-05 Login/forgot password | Auth routes and lockout rules | Partial: login view exists; real session and reset request remain |
| SF-06 Verification/reset pages | Auth endpoints and token rules | Not visual in current prototype; production pages still required |
| SF-07 Tour listing | Catalog API and catalog view | Partial: listing/cards exist; production pagination/loading states remain |
| SF-08 Search/filters | Package query contract and catalog rules | Partial: prototype has search/type filter; destination, budget, duration, date, difficulty, sort, and API wiring remain |
| SF-09 Tour detail | Package detail endpoint and detail view requirements | Partial: detail view exists; full gallery, itinerary data, FAQs, and responsive production route remain |
| SF-10 Departure picker | Availability endpoint and price tiers | Partial: prototype shows booking handoff; real picker with live seats and tier prices remains |
| SF-11 Booking step 1 | POST bookings/holds request and participant validation | Partial: modal demonstrates the concept; full participant form remains |
| SF-12 Booking step 2 | Coupon and server-total reconciliation | Partial: API contract exists; full review step remains |
| SF-13 Hold countdown/expiry | Hold response, TTL rule, booking sequence | Partial: prototype mentions a hold state; production timer and expiry redirect remain |
| SF-14 Booking success | Booking response and payment handoff | Partial: flow is described; dedicated success page remains |
| SF-15 Payment method screen | Payment init and manual fallback routes | Partial: payment behavior is specified; dedicated screen and configurable instructions remain |
| SF-16 Manual TrxID form | Manual payment contract and duplicate rules | Not visual in current prototype; production form remains |
| SF-17 Payment status | Payment state mapping and retry route | Partial: states are documented; dedicated status page remains |
| SF-18 Receipt/invoice/PDF | Receipt and invoice routes | Not visual in current prototype; production download views remain |
| SF-30 SSLCommerz checkout UX | SSLCommerz section, callback rules, retry/idempotency | Partial: return behavior is specified; production gateway screens remain |
| SF-19 My Bookings/detail | Booking history/detail routes | Partial: account summary exists; full booking list/detail remains |
| SF-20 Cancel booking | Cancellation and refund-preview routes | Not visual in current prototype; confirmation/refund modal remains |
| SF-21 Profile | GET/PATCH me and change-password routes | Partial: account view exists; production edit form remains |
| SF-22 Guest lookup | Guest lookup endpoint and security rule | Not visual in current prototype; production lookup page remains |
| SF-23 Admin refund screen | Refund endpoints and refund workflow | Partial: admin concept exists; dedicated refund queue/actions remain |
| SF-24 Admin customer table | Customer management endpoints | Partial: admin dashboard exists; customer table remains |
| SF-25 Notification bell/list | Notification endpoints and event matrix | Not visual in current prototype; production bell/list remains |
| SF-26 UX polish | Loading, empty, error, success, safe-error rules | Partial: some toasts and empty behavior exist; every async state must be completed |
| SF-27 Responsive pass | Responsive rules and 360px target | Partial: CSS has responsive behavior; must be verified on all production routes |
| SF-28 Integration bug fixes | Acceptance checklist and E2E sequence | Not a page: execute after API integration and staging deployment |
| SF-29 Booking/payment guide handover | This document, UI review PDF, screenshots, and payment sequence | Covered as handoff material; Abonty still owns the guide writing task |

### Additional Sifat responsibilities

| Master Plan task | What this handoff provides |
|---|---|
| OT-08 Booking E2E test | Booking/payment sequence, race/expiry/coupon/guest acceptance checks |
| OT-27 SSLCommerz configuration support | Environment variables, callback routes, IPN rules, sandbox/live separation |
| OT-29 Leave coverage | Handover notes, dependency list, open decisions, and task mapping |
| TC Booking 001-018 | Acceptance checklist covers happy path, holds, race, expiry, coupons, validation, guest lookup, bookings, and cancellation |
| TC-PAY-029 | SSLCommerz failure/cancellation/retry/idempotency rules |
| E2E-01, E2E-02, E2E-04, E2E-07 | Booking/payment sequence and payment/cancellation acceptance checks |

## 22. What you can use now and what you must build next

You can use `Sifat_Tour_Ostad_Frontend_Implementation/` as the current frontend baseline. The original `UI UX design/` buildless prototype remains the visual reference, while the implementation folder contains the Next.js App Router routes, shared CSS, mock data, API boundary, booking/payment screens, admin/staff screens, responsive fixes, Bengali localization, shared dropdown controls, and automated checks.

Before calling the frontend complete, the main Next.js project still needs:

1. The existing production route structure and shared design system must be preserved during backend merge.
2. Connect the API client, auth store, protected routes, 404 page, and real session handling.
3. Real catalog, package detail, departure picker, live availability, and loading/empty states.
4. A full multi-step booking flow with server seat holds, countdown expiry, coupon reconciliation, and success page.
5. Payment method, SSLCommerz return, manual TrxID, payment status, retry, receipt, invoice, cancellation, and refund screens.
6. My Bookings, guest lookup, profile editing, notification bell/list, admin refund, and customer-management screens.
7. Responsive verification from 360px through desktop and browser/device testing.
8. The Sifat-owned booking/payment test cases and staging E2E flows.

Therefore, the answer is: the assigned tasks are all represented in the task plan, checklist, implementation routes, API handoff, and test mapping. The frontend baseline is usable now, but backend wiring, live payment, real sessions, staging execution, and several production-grade screens remain dependent on the backend branch.

## 23. Current implementation audit — 09 December 2026

This is the authoritative cross-check between `Sifat_Tour_Ostad_Task_Plan.md`, `Sifat_Implementation_Checklist.md`, and the current implementation folder. The latest UI QA pass also verified that no native `<select>` remains under `app/` or `components/`; all dropdowns use the shared hero-style control.

Status meanings:

- **Implemented** — the route/component and its local interaction exist and pass the current checks.
- **Contract-ready** — the UI and API contract exist, but backend integration or server-authoritative behavior is still required.
- **Backend/staging required** — cannot be honestly completed with mock data alone.
- **Documentation/test-owned** — the deliverable is a handoff, test, coordination, or release activity rather than a standalone screen.

### Foundation and authentication

| Task | Current evidence | Status | Backend developer action |
|---|---|---|---|
| SF-01 app setup | `app/`, `components/`, `lib/`, `middleware.ts`, `package.json`, `.nvmrc`, successful production build | Implemented | Preserve the App Router routes and Node 22 requirement. |
| SF-02 API wrapper | `lib/api-client.ts`, `docs/Frontend_Backend_Integration.md` | Contract-ready | Implement all missing methods behind the existing `/api/v1` boundary and response envelope. |
| SF-03 auth store/protected routes | `middleware.ts`, auth routes, `app/not-found.tsx` | Backend/staging required | Provide HTTP-only session behavior, refresh/expiry handling, role checks, and real redirects. |
| SF-04 registration | `app/auth/register/page.tsx` | Contract-ready | Add server validation, duplicate email/mobile errors, verification-token response, and real API call. |
| SF-05 login/forgot password | `app/auth/login/page.tsx`, reset page, API map | Contract-ready | Add login session, lockout response, forgot-password request, and safe error messages. |
| SF-06 verify/reset | `app/auth/verify/page.tsx`, `app/auth/reset-password/page.tsx` | Contract-ready | Implement single-use token validation, expiry, resend, and reset mutation. |

### Catalog and discovery

| Task | Current evidence | Status | Backend developer action |
|---|---|---|---|
| SF-07 listing | `app/catalog/page.tsx`, `components/tour-card.tsx`, mock tours | Implemented | Return published packages, pagination metadata, availability, and image alt text. |
| SF-08 filters/search | catalog filter UI, `components/styled-dropdown.tsx`, and package query contract | Contract-ready | Implement destination, budget, duration, date, difficulty, sort, pagination, and empty-result responses. Preserve `type`, `duration`, and `sort` names. |
| SF-09 detail | `app/tours/[slug]/page.tsx` | Implemented | Supply complete gallery, itinerary, FAQs, terms, reviews, departures, and live prices. |
| SF-10 departure picker | `components/booking-flow.tsx`, availability contract | Contract-ready | Add selectable published departures, live seats, adult/child/infant tiers, and sold-out protection. |

### Booking and payment

| Task | Current evidence | Status | Backend developer action |
|---|---|---|---|
| SF-11 step 1 | `components/booking-flow.tsx`, shared `StyledDropdown` participant controls | Contract-ready | Replace demo contact values with validated participant/contact forms and call atomic holds. |
| SF-12 step 2 | booking review state and price breakdown | Contract-ready | Add coupon validation, server-total reconciliation, and tamper rejection. |
| SF-13 hold expiry | hold response contract and checkout route | Backend/staging required | Return `expiresAt`; frontend must count down and redirect after authoritative expiry. |
| SF-14 success/payment CTA | `app/checkout/[bookingId]/page.tsx` | Contract-ready | Return booking reference, server summary, and valid payment/instruction links. |
| SF-15 payment methods | checkout/payment routes and shared `StyledDropdown` method control | Contract-ready | Return configured manual methods only when enabled; keep amount server-authoritative. |
| SF-16 manual TrxID | `app/payment/[paymentId]/page.tsx` | Contract-ready | Enforce unique TrxID, sender number, amount, optional proof, and duplicate errors. |
| SF-17 payment status | payment route and state contract | Contract-ready | Return all six statuses, rejection reason, retry eligibility, and latest attempt. |
| SF-18 receipt/invoice | receipt/invoice API contract | Backend/staging required | Generate verified receipt/PDF and invoice only after authoritative payment state. |
| SF-30 SSLCommerz | init/callback/IPN contract and checkout CTA | Backend/staging required | Implement sandbox callbacks, IPN verification, idempotency, fail/cancel return state, and no double charge. |

### Account, guest, cancellation, admin, and notifications

| Task | Current evidence | Status | Backend developer action |
|---|---|---|---|
| SF-19 bookings | `app/bookings/page.tsx`, `app/account/page.tsx` | Contract-ready | Return current user's bookings, statuses, participants, payment state, and detail data. |
| SF-20 cancellation | refund-preview/cancellation API contract | Backend/staging required | Provide eligibility, estimate, confirmation mutation, seat release, and status history. |
| SF-21 profile | account view and `/me` contract | Contract-ready | Implement PATCH profile, change password, session revocation, and validation. |
| SF-22 guest lookup | `app/guest-lookup/page.tsx` | Contract-ready | Rate-limit reference/email lookup and issue a short-lived access token without data leakage. |
| SF-23 refund admin | admin route concept and refund API contract | Backend/staging required | Provide queue, approval, payout reference, notification, and audit trail. |
| SF-24 customer admin | admin dashboard concept and customer API contract | Backend/staging required | Add search, customer detail/bookings, block/unblock, and role protection. |
| SF-25 notifications | account/API contract | Backend/staging required | Add unread count, list, mark-read, preferences, and event delivery adapter. |

### UX, responsive, tests, and handover

| Task | Current evidence | Status | Next action |
|---|---|---|---|
| SF-26 UX polish | shared loading/error/status classes, safe API error boundary, empty-state patterns, translated controls | Contract-ready | Add complete loading/empty/error states to every live async route after API integration. |
| SF-27 responsive pass | responsive CSS, mobile menu, mobile dropdown fixes, auth form fixes, Bengali typography parity | Contract-ready | Run real browser/device checks at 360, 390, 768, 1024, and desktop on every customer route. |
| SF-28 bug fixes | `tests/smoke-test.mjs`, `npm run typecheck`, `npm test`, `npm run build` | Documentation/test-owned | Execute integration regression after backend merge and log defects in the Master Plan. |
| SF-29 guide handover | this handoff, UI review PDF, screenshots, sequence, and payment notes | Documentation/test-owned | Abonty owns final guide writing; Sifat supplies approved screenshots and notes. |
| OT-08 | booking test mapping and E2E flow | Backend/staging required | Execute race, expiry, coupon, guest, manual payment, and full booking flows on staging. |
| OT-27 | env/callback/IPN rules in this handoff | Documentation/test-owned | Sakib/Sifat/backend confirm sandbox credentials and registered callbacks; never commit secrets. |
| OT-29 | leave coverage and dependency sections | Documentation/test-owned | Push branch, list PRs, deploy staging build, and hand over residual customer-flow work. |

## 24. Backend implementation contract — merge-ready details

### Required frontend assumptions

1. Keep the existing route meanings. If a backend path changes, update `lib/api-client.ts`, `docs/Frontend_Backend_Integration.md`, and this handoff in the same pull request.
2. Return the shared `{ data, meta }` success envelope and the shared `{ error }` failure envelope.
3. Use the exact status strings documented in sections 7 and 8. Frontend badges and transitions depend on them.
4. Never trust browser totals, availability counters, payment redirects, or client language settings for authorization/business rules.
5. Preserve `Idempotency-Key` support for holds, payment initiation, manual payment, retry, cancellation, refund, and gateway/IPN processing.
6. Use ISO timestamps in API responses. The frontend formats them for Asia/Dhaka.
7. Do not rename `bookingId`, `paymentId`, `departureId`, `reference`, `tranId`, `expiresAt`, `amount`, `currency`, or `status` without updating the frontend contract.

### First integration slice

Backend developers should merge and verify in this order:

1. `GET /home`, `GET /packages`, and `GET /packages/:slug` using the existing mock shape.
2. `POST /auth/register`, `POST /auth/login`, `GET /me`, and session cookie behavior.
3. `GET /departures/:departureId/availability` and `POST /bookings/holds` with MongoDB transaction + TTL hold.
4. `GET /bookings/:bookingId`, `GET /bookings`, and guest lookup.
5. `POST /payments/init`, manual payment, payment status, and retry.
6. SSLCommerz IPN/return flow, receipt/invoice, cancellation/refund preview.
7. Admin/staff/notification endpoints and role/assignment protection.

### Definition of frontend/backend integration complete

- `NEXT_PUBLIC_USE_MOCK_API=false` works against staging without changing route components.
- Every API call returns the documented envelope and error codes.
- No mock contact, price, availability, payment, or user identity remains in a customer flow.
- Booking holds are atomic and expire server-side.
- Payment status is IPN-authoritative and retry is idempotent.
- Guest lookup is rate-limited and cannot reveal data for the wrong email.
- Responsive checks pass from 360px through desktop.
- TC-BKG-001 through TC-BKG-018, TC-PAY-029, and E2E-01/E2E-02/E2E-04/E2E-07 are recorded in the workbook with evidence.

## 25. Latest UI QA delta — 09 December 2026

The following frontend changes are now part of the merge baseline:

- `components/styled-dropdown.tsx` is the single dropdown implementation for hero search, catalog filters, booking participant counts, contact topic, and payment method.
- Dropdowns support outside-click and Escape dismissal, selected-state checkmarks, listbox semantics, keyboard-focus styling, hidden named form values, and translated labels/options.
- `app/catalog/page.tsx` no longer uses native selects. Backend query names remain `q`, `type`, `duration`, and `sort`.
- `app/contact/page.tsx` uses the `topic` field; `app/payment/[paymentId]/page.tsx` uses the payment `method` field; booking participant controls remain `adult`, `child`, and `infant` values.
- Bengali copy was expanded for shared navigation, catalog filters, contact, payment, booking flow, and tour cards. `Noto Sans Bengali` is loaded in `app/globals.css` with matching dark text color and heading/control weights.
- Static checks passed from the implementation folder: `npm run typecheck`, `npm test`, and `npm run build`.
- Browser/device click-through remains a staging/release task because browser access was unavailable during this local QA pass.
- Admin routes are now wired to frontend pages: `/admin/bookings`, `/admin/tours`, `/admin/participants`, `/admin/cms`, `/admin/staff`, `/admin/reports`, and `/admin/settings`.
- Staff workflows are now wired to `/staff/manifest`, `/staff/checkpoints`, and `/staff/incidents`; their current actions are demo-safe until role-protected APIs are connected.
- Staff checkpoint records are shared with the admin Tour Status Monitor through the browser demo store. Production replacement must expose checkpoint status updates atomically and preserve `id`, `tourId/departureId`, `title`, `location`, `scheduledTime`, `status`, and `updatedAt`.

## 26. Latest frontend add-ons — backend action list

### Admin package and media creation

The new `/admin/tours` form is the frontend contract for creating a package/tour. It captures `title`, `destination`, `durationDays`, `startingPrice`, `adultPrice`, `childPrice`, `departureDate`, `capacity`, optional `coverImageUrl`, optional `galleryImages`, and `description`. Connect submission to `POST /api/v1/admin/packages` and return the created package plus departure identifiers in the shared success envelope.

Server requirements:

- Require an authenticated admin role for create/update/publish actions.
- Validate positive numeric pricing and capacity, valid ISO date values, and supported image URLs/assets.
- Keep adult/child prices and availability server-authoritative; never trust browser totals.
- Use the approved Cloudinary signed-upload workflow for image files and persist only validated asset URLs/public IDs.
- Return field-level errors through the existing error envelope so the form can show useful validation feedback.

### Staff checkpoint workflow and admin monitoring

The staff workflow is implemented at `/staff/checkpoints`; the admin read-only monitor is embedded in `/admin/tours`. The frontend demo currently shares records through `localStorage` so the workflow can be reviewed locally. This is not a production persistence mechanism.

Canonical record fields:

```ts
type Checkpoint = {
  id: string;
  tourId: string;
  departureId?: string;
  title: string;
  location: string;
  scheduledTime: string;
  status: "upcoming" | "in_progress" | "done";
  updatedAt: string;
  updatedBy?: string;
};
```

Required behavior:

- Staff can list checkpoints, create a checkpoint, mark it in progress/done, and reopen it after a correction.
- Staff can update only departures assigned to that staff member.
- Every mutation records the authenticated actor and an ISO timestamp.
- Admin can select a departure by readable tour title and inspect completion count, progress, status, location, schedule, and latest update.
- Admin monitoring is read-only from the UI; server authorization must still enforce the admin role.
- Status transitions must be atomic and return the updated checkpoint so the frontend can refresh without stale state.

Production endpoints:

| Consumer | Endpoint | Purpose |
|---|---|---|
| Staff | `GET/PATCH /api/v1/departures/:departureId/checkpoints` | List and update assigned departure checkpoints; use `POST` for create if separated by the backend. |
| Admin | `GET /api/v1/admin/departures/:departureId/checkpoints` | Read-only monitoring data for the selected departure. |
| Staff | `GET/PATCH /api/v1/staff/manifests/:departureId` | Read and update participant arrival/check-in state. |
| Staff | `POST /api/v1/incidents` | Create a departure incident with severity, description, and optional media. |

### Release verification state

The current frontend baseline passes `npm run typecheck`, `npm test`, and `npm run build`; the smoke test verifies 34 required files/contracts and the build includes all admin/staff routes. The UI has no native selects under `app/` or `components/`. Chrome hover/click and device-width verification remain required after backend merge because browser access was unavailable in this local pass.
