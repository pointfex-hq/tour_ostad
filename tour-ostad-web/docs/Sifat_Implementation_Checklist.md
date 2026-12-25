# Sifat Implementation Checklist

This checklist is tied to `Sifat_Tour_Ostad_Task_Plan.md` and the Master Plan. A checked item means the frontend/documentation deliverable exists in this folder. A partial item means the UI contract is ready but requires the backend or staging environment before it can be fully verified.

Latest local UI QA: 09 December 2026. All app/component dropdowns now use `components/styled-dropdown.tsx`; Bengali translations and Bengali font parity were expanded; admin navigation and staff workflow routes are now implemented; checkpoint status cards and Add Checkpoint spacing were stabilized; `npm run typecheck`, `npm test`, and `npm run build` pass. Browser/device verification remains open because the browser host was unavailable during this pass.

## Foundation and authentication

- [x] SF-01 - Next.js project structure, scripts, route groups, shared assets, and environment-ready package created.
- [x] SF-02 - Typed API client wrapper with `/api/v1` base path, credentials, normalized errors, and idempotency support created.
- [~] SF-03 - Auth route boundaries and protected-flow documentation created; real session store and middleware await backend auth.
- [x] SF-04 - Registration page with required fields and success state created.
- [x] SF-05 - Login page and forgot-password API contract documented; real auth response wiring awaits backend.
- [~] SF-06 - Verification/reset route requirements documented; dedicated pages still require backend token wiring.

Additional auth protection routes are present in app/auth/verify, app/auth/reset-password, middleware.ts, and app/not-found.tsx.

## Public catalog and discovery

- [x] SF-07 - Responsive catalog page, tour cards, price, image, duration, and availability badge created.
- [~] SF-08 - Search/filter/sort UI created with shared hero-style dropdown controls; server query wiring and actual filtering behavior await API integration.
- [x] SF-09 - Tour detail route with gallery, itinerary, inclusions, exclusions, and booking entry point created.
- [~] SF-10 - Departure data model and live availability contract created; production picker requires backend availability.

## Booking flow

- [x] SF-11 - Booking step 1 participant counts, contact placeholder, validation boundary, and hold request created.
- [x] SF-12 - Booking review step and server-total reconciliation boundary created.
- [x] SF-13 - 15-minute hold response contract and checkout countdown behavior documented; expiry recovery requires live API.
- [x] SF-14 - Checkout/booking summary page and payment CTA created.

## Payment and SSLCommerz

- [x] SF-15 - SSLCommerz and manual fallback payment method UX created/documented.
- [x] SF-16 - Manual TrxID payment status form created with pending-verification state.
- [x] SF-17 - Payment status and retry contract created.
- [x] SF-18 - Receipt/invoice API and UI handoff documented; final PDF response requires backend.
- [x] SF-30 - SSLCommerz init, callback, IPN-authoritative state, retry, and no-double-charge rules documented.

## Account, cancellation, refund, and admin customer flows

- [x] SF-19 - Account view with booking summary and payment status created.
- [~] SF-20 - Cancellation/refund-preview contract documented; confirmation action requires backend.
- [x] SF-21 - Profile presentation created; edit/change-password API boundaries documented.
- [x] SF-22 - Guest lookup route contract documented; secure lookup page needs backend token integration.
- [~] SF-23 - Admin refund workflow and routes documented; dedicated refund queue requires backend data.
- [~] SF-24 - Admin customer management requirement and API routes documented; table requires live data.
- [~] SF-25 - Notification API and event matrix documented; production bell/list requires notification service.

## UX, responsive work, and stabilization

- [x] SF-26 - Shared loading/error/success/status patterns and safe error rules documented.
- [x] SF-27 - Responsive CSS for mobile, tablet, and desktop created, including mobile dropdown, navigation, hero, and auth-form collision fixes.
- [~] SF-28 - Smoke-test scripts and acceptance checklist created; integration bug pass starts after backend merge.
- [x] SF-29 - Backend handoff documentation, route map, API contracts, and screenshot-ready visual baseline created.
- [x] Admin/staff frontend surface - Admin navigation routes, tables, CMS/settings/report views, staff manifest, checkpoint, and incident workflows created with backend endpoint handoff notes.
- [x] Staff checkpoint monitoring - Staff can add and complete journey checkpoints; admin can select a tour and monitor checkpoint progress in the Tours and departures view.
- [x] Admin package creation - Admin can create a MongoDB-backed package, departure, price tiers, and a complete day-by-day itinerary; server validation covers dates, numbers, and 500-word text limits.
- [x] Admin package image upload - JPEG/PNG/WebP/AVIF uploads are server-signed with Cloudinary credentials and saved as approved MongoDB media assets.
- [x] Admin tour status monitoring - Admin can select a human-readable tour/departure and review checkpoint totals, progress, statuses, locations, scheduled times, and latest updates.
- [x] Checkpoint UI stabilization - Staff/admin checkpoint cards use consistent status/action sizing and the Add Checkpoint action is separated from the scheduled-time field on mobile and desktop.

## Additional responsibilities

- [~] OT-08 - Booking E2E plan and test cases documented; staging execution requires merged backend.
- [x] OT-27 - SSLCommerz environment variables, callback paths, and security rules documented.
- [x] OT-29 - Leave-coverage handoff documentation and dependency map created.

## Test ownership

- [x] TC-BKG-001 through TC-BKG-018 - Scenarios mapped in the backend handoff and smoke checklist.
- [x] TC-PAY-029 - SSLCommerz failure/cancellation/retry scenario mapped.
- [x] E2E-01, E2E-02, E2E-04, E2E-07 - Customer-side flow sequence and acceptance expectations mapped.

## Remaining before final production sign-off

- [x] Install dependencies and run the real Next.js build in the project environment with Node 22.22.0.
- [ ] Connect the API client to the backend branch and disable mock mode.
- [ ] Add server session store and middleware protection.
- [ ] Execute booking race, expiry, coupon, guest lookup, manual payment, and SSLCommerz sandbox tests on staging.
- [ ] Complete browser/device responsive pass from 360px through desktop.
- [ ] Record all test results and defects in the Master Plan workbook.
- [ ] Re-run this checklist after backend merge and mark the partial items complete only after evidence exists.

## Latest backend handoff checklist — 09 December 2026

- [x] Replace the admin package form's demo confirmation with `POST /api/v1/admin/packages`; validate numeric prices/capacity, dates, admin authorization, and media ownership on the server.
- [x] Implement server-signed Cloudinary uploads for cover and gallery images; keep credentials server-only.
- [ ] Replace `tour-ostad-checkpoints` browser persistence with authenticated checkpoint API calls.
- [ ] Enforce staff assignment checks for checkpoint create/update and record `updatedBy` plus ISO `updatedAt`.
- [ ] Provide admin read-only checkpoint monitoring by `departureId`, including `upcoming`, `in_progress`, and `done` statuses.
- [ ] Connect manifest, incident, booking, CMS, staff, reports, and settings actions to the routes in `Frontend_Backend_Integration.md`.
- [ ] Run browser/device verification after the backend merge; the current local pass could not access Chrome.
