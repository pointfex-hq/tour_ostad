# MO-09 — Atomic Seat Hold

`POST /api/v1/bookings/holds` creates a `Pending` booking and a 15-minute `Active` seat hold in one MongoDB transaction.

- `Idempotency-Key` is required (8–200 characters); replay returns the original booking/hold.
- Prices are loaded from server-side adult/child/infant tiers; client price fields are rejected.
- Availability is recalculated from capacity, confirmed seats, and unexpired active holds inside the transaction.
- The departure document is written in the transaction to force concurrent requests to serialize and prevent write-skew overbooking.
- The existing TTL index removes expired holds eventually; every capacity query also excludes expired holds immediately.
- The response and errors are `no-store` and use the shared envelope.

Full participant records belong to MO-11. Live concurrency verification requires Atlas or a local replica-set MongoDB; contract tests require no credentials.
