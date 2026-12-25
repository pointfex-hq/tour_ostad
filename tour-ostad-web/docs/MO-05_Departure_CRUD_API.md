# MO-05 — Departure CRUD and Capacity Protection

MO-05 adds admin departure management, exact participant pricing, booking-window validation, lifecycle actions, and server-derived seat availability.

## Endpoints

| Method | Route | Behavior |
| --- | --- | --- |
| `GET` | `/api/v1/admin/departures` | List/filter departures with prices and live held-seat counts. |
| `POST` | `/api/v1/admin/packages/:packageId/departures` | Create a draft departure and its adult/child/infant tiers atomically. |
| `GET` | `/api/v1/admin/departures/:departureId` | Read one departure with server-derived availability. |
| `PATCH` | `/api/v1/admin/departures/:departureId` | Update editable departure fields and selected price tiers. |
| `POST` | `/api/v1/admin/departures/:departureId/publish` | Move `Draft` to `Published` after readiness checks. |
| `POST` | `/api/v1/admin/departures/:departureId/cancel` | Cancel `Published`/`Scheduled` departure and release active holds. |

## Create contract

```json
{
  "startDate": "2027-01-20T06:00:00+06:00",
  "endDate": "2027-01-22T18:00:00+06:00",
  "meetingPoint": "Dhanmondi, Dhaka",
  "capacity": 20,
  "bookingOpensAt": "2026-12-20T00:00:00+06:00",
  "bookingClosesAt": "2027-01-19T18:00:00+06:00",
  "cancellationCutoffHours": 48,
  "prices": { "adult": 8900, "child": 6900, "infant": 0 }
}
```

Plain ISO dates (`YYYY-MM-DD`) or ISO date-times with timezone are accepted. BDT prices and capacity are integers. MongoDB stores prices and seat counts as exact BSON integers, not floating-point values.

New API records always store `cancellationCutoffHours`. Older MO-02 demo records remain readable and receive a 48-hour response default, so the schema extension does not break the independently mergeable seed-data PR.

## Capacity and availability

The API derives:

```text
availableSeats = capacity - confirmedSeats - unexpired Active seat holds
```

Capacity updates below `confirmedSeats + heldSeats` return `409 CONFLICT`. Expired holds are ignored even if MongoDB's asynchronous TTL monitor has not removed them yet. Availability is `not_open`, `available`, `limited`, or `sold_out` and never trusts a browser counter.

## Lifecycle

```text
Draft -> Published -> Scheduled -> InProgress -> Completed
                  \-> Cancelled
```

- Direct status writes are rejected by strict request schemas.
- `Draft`, `Published`, and `Scheduled` records may update schedule/capacity/prices subject to capacity protection.
- `InProgress`, `Completed`, and `Cancelled` records are immutable through the update endpoint.
- Publishing requires a future start date and all three price tiers.
- Cancellation is allowed only from `Published` or `Scheduled`; it records a reason and releases unexpired active holds in the same transaction.

All endpoints use the shared admin boundary, response envelope, CORS, rate limiting, correlation ID, and audit service. RH-08 will replace the interim admin headers without changing payloads. Live create/update/cancel verification requires Atlas or a local replica set because multi-collection writes are transactional.
