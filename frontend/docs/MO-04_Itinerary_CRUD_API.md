# MO-04 — Itinerary Day CRUD

MO-04 adds the admin itinerary contract used by the package builder and the ordered public itinerary display.

## Endpoints

| Method | Route | Behavior |
| --- | --- | --- |
| `GET` | `/api/v1/admin/packages/:packageId/itinerary` | Return all days ordered by `dayNumber`. |
| `POST` | `/api/v1/admin/packages/:packageId/itinerary` | Append one day to a draft package. |
| `PATCH` | `/api/v1/admin/packages/:packageId/itinerary/:dayId` | Edit one draft itinerary day. |
| `DELETE` | `/api/v1/admin/packages/:packageId/itinerary/:dayId` | Delete one day and close the resulting order gap. |
| `PUT` | `/api/v1/admin/packages/:packageId/itinerary/reorder` | Replace the order using every current day ID exactly once. |

All routes use the shared `{ data, meta }` / `{ error }` envelope, CORS, correlation IDs, rate limiting, and the interim MO-03 admin actor contract. RH-08 will replace `x-actor-role: admin` and `x-actor-id` with session authentication without changing these route payloads.

## Write contract

Create accepts:

```json
{
  "dayNumber": 1,
  "title": "Arrival and orientation",
  "titleBn": null,
  "body": "Meet the guide, settle in, and review the journey plan.",
  "bodyBn": null,
  "location": "Bandarban town",
  "mediaIds": []
}
```

`dayNumber` is optional on create. The server always appends at the next contiguous position; when supplied, it must match that position. Editing does not accept `dayNumber`; clients use the reorder endpoint instead.

Reorder accepts:

```json
{
  "orderedDayIds": [
    "000000000000000000000002",
    "000000000000000000000001"
  ]
}
```

The list must contain every current itinerary day exactly once. The server assigns `1..N` and uses a MongoDB transaction plus a collision-safe temporary order so the unique `(packageId, dayNumber)` index remains valid.

## Lifecycle and invariants

- Only `Draft` packages may create, edit, delete, or reorder itinerary days.
- `Published` and `Archived` package mutations return `409 CONFLICT`.
- A package cannot have more itinerary days than `durationDays`.
- Deletion compacts all following day numbers inside the transaction.
- IDs, text lengths, optional location/media, and request sizes are validated server-side.
- Every successful mutation records an audit event.

MongoDB transactions require a replica set or Atlas deployment for live delete/reorder verification. Unit/contract tests cover validation, exact BSON integer storage, contiguous ordering, and lifecycle protection without requiring account credentials.
