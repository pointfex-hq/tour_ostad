# MO-02 — Demo Seed Data

Owner: Mostofa

Task: MO-02

## Purpose

MO-02 provides a repeatable development/test dataset for frontend integration, QA, presentation, and later E2E execution. It depends on the MO-01 collection validators and indexes.

The seed never deletes unrelated records. It uses deterministic ObjectIds and idempotent `replaceOne` upserts so rerunning it refreshes the same demo records instead of creating duplicates.

## Included scenarios

- One active demo user for every role: Admin, TourManager, Guide, Staff, and Customer.
- Published Sajek and Saint Martin packages plus a draft Sylhet package.
- Ordered itineraries and adult/child/infant price tiers.
- Available, limited, sold-out, and draft departure scenarios.
- Pending, confirmed, and completed bookings.
- Active seat hold with a fresh 15-minute expiry.
- PendingVerification and Verified payment examples.
- Manager, guide, and support staff profiles plus departure assignments.
- Participant manifest records.
- Active percentage coupon.
- Published Home, FAQ, and Terms CMS content.
- Approved completed-booking review.
- Read in-app booking notification.

All demo identities use the reserved `.test` domain and synthetic Bangladesh-format mobile numbers. No real credentials or personal data are included. Password hashes are deliberately null until the RH authentication flow provides the approved hashing and account-setup mechanism.

## Usage handoff

The caller owns the MongoClient lifecycle. Install MO-01 before seeding:

```ts
import { installCoreDatabaseSchema, seedDemoData } from '@/lib/db';

await installCoreDatabaseSchema(db);
const result = await seedDemoData(db, {
  environment: 'development',
});
```

Production seeding is rejected. Only `development` and `test` are accepted.

## Safety behavior

- Stable `_id` values make reruns deterministic.
- Existing demo records with those IDs are refreshed.
- Non-demo records are untouched.
- The seed never calls `dropCollection`, `deleteMany`, or database-wide cleanup.
- Exact monetary values use BSON `Long`; counts use BSON `Int32`.
- The active seat hold expiry is recalculated from the supplied execution time.

## Verification

```bash
npm run typecheck
npm test
npm run build
```

The MO-02 tests verify role coverage, catalog scenarios, stable identifiers, exact BSON numeric types, relationship integrity, non-destructive upserts, and production-environment rejection.
