# MO-03 — Package CRUD and Publish Validation

Owner: Mostofa

Task: MO-03

## Endpoints

```text
GET   /api/v1/admin/packages
POST  /api/v1/admin/packages
GET   /api/v1/admin/packages/:packageId
PATCH /api/v1/admin/packages/:packageId
POST  /api/v1/admin/packages/:packageId/publish
POST  /api/v1/admin/packages/:packageId/archive
```

All endpoints use the shared `{ data, meta }` / `{ error }` envelopes, CORS, rate-limit headers, correlation IDs, MongoDB exact-money values, and immutable audit calls.

## Temporary authorization boundary

RH-08 is not available yet. Until verified sessions/RBAC land, the route follows the existing backend interim convention:

```text
x-actor-role: admin
x-actor-id: <authenticated actor id>
```

Missing or non-admin callers receive 401/403 before a database connection is opened. RH-08 must replace this header boundary without changing endpoint payloads.

## Create/update contract

Package writes accept:

- `slug`
- `title`, optional `titleBn`
- `description`, optional `descriptionBn`
- `destination`
- `durationDays`
- `difficulty`: `easy`, `moderate`, or `challenging`
- Integer `startingPrice` in BDT
- Inclusions and exclusions
- FAQ entries
- Optional approved media IDs

New packages always start as `Draft`. Archived packages cannot be edited or republished. Duplicate slugs return a safe 409 conflict.

## Publish validation

Publish is blocked until the package has all of the following:

1. Title.
2. Description.
3. Non-negative starting price.
4. At least one itinerary day.
5. At least one Published/Scheduled departure.
6. At least one price tier for an approved departure.

Missing requirements return 422 field errors. The browser cannot bypass the server-side checks.

## Database and RH-02 handoff

Package repositories accept a MongoDB `Db`. Route Handlers use a small lazy, process-level MongoClient adapter configured by:

```env
MONGODB_URI=mongodb://localhost:27017/tour_ostad
MONGODB_DB_NAME=tour_ostad
```

RH-02 may extend or replace the connection lifecycle without changing the package repository/service contract.

## Verification

```bash
npm run typecheck
npm test
npm run build
```

Tests cover request validation, publish blockers, interim admin authorization, exact BSON storage, and archived-package protection.
