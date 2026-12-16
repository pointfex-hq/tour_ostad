# Tour Ostad — Sifat's Complete Task Plan

Source: `Tour_Ostad_Master_Plan.xlsx` (merged master plan v2.0, 07 December 2026).

This document consolidates every assignment connected to Sifat in the Master Plan workbook. It separates completed SRS/documentation work from current implementation, testing, coordination, and handover work.

## 1. Project context

Tour Ostad is a complete web-based tour booking and management system covering public tour discovery, customer accounts, booking and seat capacity, payments, refunds, notifications, admin operations, staff and guide workflows, participant management, tour tracking, reports, reviews, and promotions.

Confirmed stack:

- React + Next.js single full-stack codebase
- Node.js LTS
- MongoDB
- Cloudinary
- Cloudinary package image uploads
- SSLCommerz hosted payments for bKash, Nagad, Rocket, and cards
- Manual TrxID payment as a configurable fallback

Sifat's main project role is frontend developer for the customer application, booking/payment UI owner, and booking/customer-flow test owner.

Important project dates from the workbook:

- SRS approval target: 08 December 2026
- Staging target: 11 December 2026
- Feature complete: 19 December 2026
- Regression: 20 December 2026
- UAT and production: 21 December 2026
- Final submission: 22 December 2026
- Sifat unavailable: 19–21 December 2026
- Sifat returns: 22 December 2026

## 2. Sifat's completed SRS assignments

These assignments are marked `Completed` in the Task Allocation tab. The PM still needs to review them and enter final marks.

1. `SF-01` — Customer Account & Profile, SRS §5.2
   - Specify registration, login, guest booking, profile management, password recovery, and booking history.
   - Deliverable: customer-account functional requirements and acceptance criteria.

2. `SF-02` — Tour Package & Schedule, SRS §5.3
   - Specify package CRUD, publish/archive behavior, itinerary, departures, capacity, and lifecycle states.
   - Deliverable: tour-package and schedule requirements.

3. `SF-03` — Booking Management, SRS §5.4
   - Specify booking journey, participant fields, seat rules, approval modes, booking statuses, and cancellation.
   - Deliverable: booking functional requirements and workflow.

4. `SF-04` — Payment, Invoice & Refund, SRS §5.5
   - Specify payment methods, full/advance payment, verification, receipts, refunds, and edge cases.
   - Deliverable: payment workflow and functional requirements.

5. `SF-05` — Notifications & Communication, SRS §5.6
   - Specify booking, payment, cancellation, and refund notifications; email/SMS/WhatsApp channels; delivery status.
   - Deliverable: notification requirements and notification matrix.

6. `SF-06` — Business Rules, SRS §9
   - Record booking, seat, capacity, payment, cancellation, refund, and coupon rules.
   - Keep unconfirmed values marked as TBD.
   - Deliverable: business-rule register.

7. `SF-07` — Booking, Payment, and Cancellation Activity/Sequence Diagrams, SRS §11
   - Draw normal, alternate, and failure flows.
   - Deliverable: activity and sequence diagrams.

8. `SF-08` — Booking and Tour State-Machine Diagrams, SRS §11
   - Draw booking-lifecycle and tour-lifecycle state machines.
   - Deliverable: state-machine diagrams.

9. `SF-09` — Booking/Payment Acceptance Criteria, SRS §13
   - Write testable acceptance criteria and scenarios for booking, payment, cancellation, and refund.
   - Deliverable: acceptance criteria and test scenarios.

## 3. Direct frontend implementation tasks

The following tasks are assigned to Sifat in the Frontend tab. Unless noted otherwise, the status in the workbook snapshot is `Not Started`.

### 3.1 Foundation and authentication

1. `SF-01` — Set up the Next.js full-stack app
   - React UI, API routes, routing, folder structure, environment configuration, and ESLint.
   - Done when the single Next.js codebase runs locally with routes and environment configuration ready.

2. `SF-02` — Build the API client wrapper
   - Base URL, JWT/session attachment, refresh handling, unified error handling.
   - Dependency: `SF-01`, `RH-03`.
   - Done when all frontend API calls use the common client.

3. `SF-03` — Build auth store/context and protected routes
   - Persist login state, guard protected routes, redirect unauthorized users, and add a 404 page.
   - Dependency: `SF-01`.

4. `SF-04` — Build the registration page
   - Name, email, mobile, password, validation, and duplicate email/mobile errors.
   - Dependency: `SF-03`, `RH-05`.

5. `SF-05` — Build login and forgot-password pages
   - Valid login, token/session storage, invalid-login states, and password recovery entry point.
   - Dependency: `RH-06`.

6. `SF-06` — Build email-verification and reset-password pages
   - Token flow, invalid/expired token states, and resend behavior.
   - Dependency: `RH-05`, `RH-07`.

### 3.2 Public catalog and tour discovery

7. `SF-07` — Build the tour-listing page
   - Cards, images, prices, duration, pagination, and loading skeletons.
   - Dependency: `MO-06`.

8. `SF-08` — Build search and filters
   - Destination, budget, duration, departure date, and difficulty.
   - Include empty-result behavior.
   - Dependency: `SF-07`.

9. `SF-09` — Build the tour-detail page
   - Gallery, day-by-day itinerary, inclusions, exclusions, FAQ, and mobile layout.
   - Dependency: `MO-07`.

10. `SF-10` — Build the departure picker
    - Departure dates, live seats left, adult/child/infant prices, and selectable bookable dates only.
    - Dependency: `MO-05`.

### 3.3 Booking flow

11. `SF-11` — Booking form step 1
    - Participant counts, contact information, participant details, and SRS validation.
    - Start the seat-hold request.
    - Dependency: `SF-10`.

12. `SF-12` — Booking form step 2
    - Review summary, coupon entry, itemized price breakdown, and server-total reconciliation.
    - Invalid coupons must preserve the standard price.
    - Dependency: `MO-11`.

13. `SF-13` — Seat-hold countdown and expiry recovery
    - Display the 15-minute hold timer.
    - When the hold expires, return the user to the departure picker.
    - Dependency: `MO-09`, `MO-10`.

14. `SF-14` — Booking success page
    - Show booking reference and summary.
    - Provide the Pay Now/payment-instructions CTA.
    - Dependency: `MO-11`.

### 3.4 Payment and SSLCommerz

15. `SF-15` — Payment-method screen
    - SSLCommerz hosted checkout is the default.
    - Show configured manual bKash/Nagad/Rocket fallback instructions only when enabled.
    - Display the correct merchant number and amount.
    - Dependency: `MO-16`.

16. `SF-16` — Manual fallback TrxID form
    - TrxID is required and must be unique.
    - Collect sender number and amount.
    - Screenshot is optional and must never block submission.
    - Show duplicate-TrxID errors.
    - Dependencies: `SF-15`, `MO-16`, `MO-17`.

17. `SF-17` — Payment-status page
    - Render `Pending`, `Pending Verification`, `Verified`, `Rejected`, and `Failed`.
    - Show rejection reasons.
    - Support retry and resubmit behavior.
    - Dependencies: `MO-19`, `MO-20`.

18. `SF-18` — Receipt/invoice view and PDF download
    - A verified payment must show a downloadable receipt.
    - Dependency: `MO-21`.

19. `SF-30` — SSLCommerz checkout UX
    - Pay via SSLCommerz hosted checkout.
    - Build informational success, failure, and cancellation return pages.
    - Add retry behavior without double charging.
    - Return pages must show authoritative server state only.
    - Never confirm payment from the browser redirect.
    - Dependencies: `SF-14`, `RH-31`.
    - This task is new in the v2.0 plan and must be completed before the leave period.

### 3.5 Account, cancellation, refund, and admin customer flows

20. `SF-19` — My Bookings and booking-detail page
    - Booking status, payment status, participant summary, and status badges.
    - Dependency: `MO-12`.

21. `SF-20` — Cancel-booking flow
    - Eligibility check, refund estimate, and confirmation dialog.
    - Dependency: `MO-13`.

22. `SF-21` — Profile page
    - Edit personal information and change password.
    - Dependency: `RH-09`.

23. `SF-22` — Guest booking lookup
    - Lookup by booking reference and email.
    - Allow guests to view the booking and pay without an account.
    - Dependency: `MO-14`.

24. `SF-23` — Admin refund-management screen
    - Pending-refund list, approval action, payout reference, and customer notification.
    - Dependencies: `MO-22`, `AB-12`.

25. `SF-24` — Admin customer-management table
    - Search customers, view customer details and bookings, and block/unblock.
    - Dependency: `MO-29`.

26. `SF-25` — In-app notification bell and notification list
    - Unread count, notification list, and mark-as-read.
    - Dependency: `MO-25`.

### 3.6 UX, responsive work, and stabilization

27. `SF-26` — Customer-app UX polish
    - Empty states, loading states, success/error toasts, and error pages.
    - No raw API errors should be visible to customers.

28. `SF-27` — Responsive customer-app pass
    - Verify all customer screens from 360px through desktop.
    - This task was pulled forward because of Sifat's leave and must be complete by 18 December.

29. `SF-28` — Customer-app integration bug fixes
    - Close all critical/high customer-flow bugs.
    - Sifat must complete the main fixes by 18 December and hand over residual work to Abonty.

### 3.7 Reassigned guide contribution

30. `SF-29` — Customer booking/payment user guide
   - The writing task is reassigned to Abonty because Sifat is away.
   - Sifat must still provide screenshots and booking/payment notes by 18 December.

## 4. Additional non-frontend work connected to Sifat

1. `OT-08` — Booking E2E test
   - Execute the complete booking journey on staging.
   - Cover seat race, hold expiry, coupons, and guest booking.
   - Dependencies: `SF-16`, `MO-11`.
   - Deadline: 14 December 2026.

2. `OT-27` — SSLCommerz merchant credentials and configuration
   - The task owner is Sakib, but the workbook identifies Sifat as working with Sakib and the client.
   - Help obtain the sandbox store ID/key.
   - Confirm IPN URL registration, enabled payment methods, and verification mode.
   - Ensure credentials stay in protected configuration.
   - Deadline: 10 December 2026.

3. `OT-29` — Leave coverage
   - This is PM-owned, but Sifat must complete the handover inputs and ensure Abonty can continue customer-flow work during 19–21 December.

## 5. Sifat's test responsibilities

### 5.1 TC Booking — all 18 cases

Sifat is the primary tester for every case in the `TC Booking` tab. All cases must be executed by 18 December.

1. `TC-BKG-001` — Logged-in customer booking happy path.
2. `TC-BKG-002` — Seat hold reduces availability for other users.
3. `TC-BKG-003` — Concurrent last-seat race; only one booking wins.
4. `TC-BKG-004` — Hold countdown and expiry recovery.
5. `TC-BKG-005` — Submit after hold expiry is rejected.
6. `TC-BKG-006` — Insufficient-seat message and no hold creation.
7. `TC-BKG-007` — Invalid coupon preserves standard price.
8. `TC-BKG-008` — Valid coupon discount is calculated server-side.
9. `TC-BKG-009` — Client-side price tampering is rejected.
10. `TC-BKG-010` — Participant required-field validation.
11. `TC-BKG-011` — Bangladeshi mobile-number validation.
12. `TC-BKG-012` — Guest booking without an account.
13. `TC-BKG-013` — Guest lookup with the correct reference and email.
14. `TC-BKG-014` — Wrong guest email does not reveal booking data.
15. `TC-BKG-015` — My Bookings displays correct statuses.
16. `TC-BKG-016` — Eligible cancellation shows refund estimate and releases seats.
17. `TC-BKG-017` — Non-eligible cancellation behavior.
18. `TC-BKG-018` — Cancellation is rejected after the tour is in progress/completed.

### 5.2 Additional payment test

19. `TC-PAY-029` — SSLCommerz gateway failure/cancellation
   - Payment becomes `Failed`.
   - Seat/hold behavior follows the approved rule.
   - Retry creates a new attempt.
   - No double charge occurs.

### 5.3 End-to-end flows

Sifat is responsible for the customer-side portions of these E2E flows:

1. `E2E-01` — Browse, book, pay through the manual TrxID fallback without a screenshot, verify, and receive receipt.
2. `E2E-02` — Guest booking, payment, and booking lookup.
3. `E2E-04` — Cancellation and refund, with Mostofa leading the full flow during Sifat's absence.
4. `E2E-07` — SSLCommerz sandbox gateway journey, coordinated with backend owners.

All Sifat-owned cases and first-run customer E2E coverage must be completed by 18 December. Abonty handles customer-flow retests during 19–21 December.

## 6. Testing rules Sifat must follow

For every test case:

1. Set the result in the correct TC tab.
2. Record `Executed On`.
3. Record actual observations when useful.
4. If the case fails, create a linked Defect Log row.
5. Include reproduction steps, environment, browser, severity, priority, and owner.
6. Retest after the fix.
7. Record the retest result and close the defect only when verified.

Release rules:

- No Critical/High defect may remain open at submission.
- Gate G1 requires all Booking and Payment P1 cases to pass.
- E2E-01 to E2E-04 and E2E-07 must pass for the payment gate.
- Gate G3 requires all P1 tests to pass, at least 95% P2 pass rate, zero open S1/S2 defects, and completed responsive testing.
- Staging uses sandbox payments only.
- Never use real money or live gateway credentials in staging.

## 7. Cross-team dependencies

Coordinate closely with these teammates and tasks:

- Rahid: API conventions, authentication APIs, RBAC, SSLCommerz adapter/IPN validation, `RH-31`, `RH-32`.
- Mostofa: MongoDB, catalog, departure, booking, payment, refund, invoice, and notification APIs.
- Abonty: shared design system, admin/staff portal, payment-verification screens, and leave coverage.
- Sakib: PM review, client decisions, SSLCommerz credentials, release gates, UAT, and final submission.

Important data and environment dependencies:

- Staging must be available before meaningful test execution.
- Seed data and test accounts must exist.
- SSLCommerz sandbox credentials are needed for gateway testing.
- Manual TrxID fallback must remain available if gateway credentials are delayed.
- Refund policy must be confirmed or implemented through configurable defaults.
- Notification provider approval is still open; email-first is the current assumption.

## 8. Leave and handover checklist

The handover deadline is 18 December 2026 at end of day. PM sign-off is blocked until these items are complete.

1. Push all branches.
2. List all open pull requests with their status and next step.
3. Ensure there is no local-only work.
4. Deploy the latest customer app to staging.
5. Confirm the staging smoke checklist is green.
6. Execute all 18 `TC Booking` cases.
7. Execute `TC-PAY-029`.
8. Record results and execution dates in the workbook.
9. Add reproduction steps, environment, and severity for every open customer-flow defect.
10. Provide booking/payment screenshots and notes for Abonty's `SF-29` guide.
11. Complete a walkthrough with Abonty covering code structure, state flows, and known issues.
12. Hand blockers and risks to Sakib in writing.
13. Confirm Abonty has repository access, staging access, and working test-account access.

Coverage during 19–21 December:

- Abonty: customer-app fixes, customer-flow retests, E2E-02 customer steps, and responsive/browser retests.
- Mostofa: leads the full E2E-04 cancellation/refund journey.
- Sakib + Abonty: customer-flow UAT support.

After returning on 22 December, Sifat must review residual customer-flow fixes, verify the handover outcome, and support final submission checks.

## 9. Recommended execution order

1. Pull the latest repository and create a working branch.
2. Confirm the Next.js, MongoDB, Cloudinary, and environment setup with the backend team.
3. Complete `SF-01`.
4. Complete `SF-02` and agree on the common API error format.
5. Complete `SF-03`.
6. Agree on endpoint contracts with Rahid and Mostofa.
7. Complete `SF-04` to `SF-06`.
8. Complete `SF-07` to `SF-10`.
9. Complete `SF-11` to `SF-14`.
10. Connect the booking flow to staging APIs.
11. Complete `SF-15` to `SF-18` and `SF-30`.
12. Test both SSLCommerz sandbox and manual TrxID fallback paths.
13. Complete `SF-19` to `SF-23`.
14. Complete `SF-24` and `SF-25`.
15. Complete `SF-26`.
16. Complete `SF-27` and `SF-28` before 18 December.
17. Execute `OT-08`, all `TC Booking` cases, `TC-PAY-029`, and the assigned E2E flows.
18. Fix and retest all customer-flow defects.
19. Complete the handover checklist.
20. Return on 22 December, review residual fixes, and support final submission.

## 10. Workbook consistency note

The Dashboard reports 30 Sifat frontend tasks. The explicit frontend rows show `SF-01` through `SF-28` plus `SF-30`; `SF-29` is assigned to Abonty but still requires Sifat's screenshots and notes. Treat Sifat's direct frontend build work as 29 explicit tasks, with `SF-29` as a handover contribution.
