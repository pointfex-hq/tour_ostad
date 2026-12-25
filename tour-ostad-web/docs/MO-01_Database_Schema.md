# MO-01 — MongoDB Core Schema Contract

Owner: Mostofa

Task: MO-01

Schema version: 1

## Scope

MO-01 defines strict MongoDB collection validators and deterministic indexes for the Tour Ostad core domains. It intentionally does not own the application-wide MongoClient lifecycle; RH-02 can pass its connected `Db` instance to `installCoreDatabaseSchema`.

The schema uses the official MongoDB Node.js driver. Money fields accept BSON `int`, `long`, or `decimal` values and reject floating-point `double` values. Bengali strings remain native UTF-8.

## Collections

| Domain | Collections |
|---|---|
| Identity | `users`, `roles`, `userRoles`, `authTokens` |
| Catalog | `packages`, `itineraryDays`, `departures`, `priceTiers` |
| Booking | `bookings`, `seatHolds`, `cancellationRequests`, `coupons`, `couponRedemptions` |
| Finance | `payments`, `gatewayTransactions`, `refunds`, `invoices`, `receipts` |
| Operations | `staff`, `staffAssignments`, `participants`, `tasks`, `incidents`, `announcements` |
| Content | `notifications`, `notificationTemplates`, `cmsContent`, `mediaAssets`, `reviews` |
| Audit/reporting | `auditEvents`, `reportExports` |

## Critical constraints

- Normalized email and mobile are unique.
- Package slug and booking reference are unique.
- Payment `tranId` is unique.
- Gateway `valId` is unique when present.
- Seat holds and auth tokens have TTL indexes on `expiresAt`.
- A coupon can be redeemed only once per booking.
- A participant seat label is unique within a departure when assigned.
- Audit events are indexed by target, actor, correlation ID, outcome, and creation time.

TTL deletion is asynchronous. Booking availability logic must always ignore non-active or already expired holds even before MongoDB's TTL monitor removes the document.

## Installation handoff

```ts
import { installCoreDatabaseSchema } from '@/lib/db';

const result = await installCoreDatabaseSchema(db);
```

The installer is idempotent:

- It creates missing collections with strict validation.
- It updates validators on existing collections using `collMod`.
- It creates or reconciles named indexes.
- It never drops collections or indexes.

If an existing index has the same name but an incompatible definition, MongoDB will reject installation. Resolve that conflict through an explicit reviewed migration; do not silently drop production indexes.

## Verification

Run:

```bash
npm run typecheck
npm test
npm run build
```

The database contract tests verify collection coverage, uniqueness constraints, TTL indexes, exact-money types, and non-destructive installer behavior without requiring an Atlas account.

Final environment verification will run the installer against a disposable local or Atlas development database after RH-02 supplies the shared connection layer.
