# MO-11 — Booking Submit and Participant Details

```text
POST /api/v1/bookings/:bookingId/submit
Idempotency-Key: <same key used for the hold>
```

The request contains `participantDetails` with one record for every held adult, child, and infant. The transaction:

1. verifies the booking/key and returns the previous response when already submitted;
2. rejects missing, consumed, or expired holds;
3. validates participant type counts against the held counts;
4. reloads adult/child/infant prices from MongoDB and recalculates totals;
5. creates participant records;
6. changes the hold from `Active` to `Consumed`;
7. records `submittedAt` while the booking remains `Pending` for MO-12 review/state transitions.

Client-supplied prices/totals are rejected by the strict request schema. The response is `no-store`. Live atomic verification requires Atlas or a local replica set.
