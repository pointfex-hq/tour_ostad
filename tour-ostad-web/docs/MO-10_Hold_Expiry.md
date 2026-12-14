# MO-10 — Hold Expiry Handling

MO-10 makes the 15-minute server expiry authoritative even before MongoDB TTL cleanup.

```text
GET /api/v1/bookings/:bookingId/hold
Idempotency-Key: <same key used to create the hold>
```

The endpoint returns only hold metadata (`status`, `expiresAt`, `secondsRemaining`), uses `no-store`, and reveals no contact or booking details. When an `Active` hold has passed `expiresAt`, the read idempotently marks it `Expired`.

`expireStaleHoldsBatch(db, now, limit)` is the scheduler-neutral batch service. A future cron, queue worker, or deployment scheduler can call it without changing expiry rules.

MongoDB TTL may delete a hold shortly after expiry. The booking therefore mirrors `idempotencyKey` and `holdExpiresAt`; replay cannot reserve seats again after the hold document disappears. These fields and their sparse unique index are backward-compatible with MO-02 seed records.

Availability and capacity logic already filters `expiresAt > now`, so seats are released logically at the exact expiry time regardless of batch/TTL timing. Live TTL and batch verification needs Atlas or a local replica set.
