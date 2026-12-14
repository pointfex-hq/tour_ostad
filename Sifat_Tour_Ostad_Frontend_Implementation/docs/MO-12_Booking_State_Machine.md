# MO-12 Booking Status Machine and Payment Confirmation Hook

## Rules implemented

- `Pending -> Confirmed` is allowed only through an authenticated admin approval or the internal verified-payment hook.
- The payment hook accepts only a persisted `Verified` `Full` or `Advance` payment and auto-confirms only when the package uses `AutoPayment` mode.
- Packages without an explicit mode remain `AdminApproval` for backward-compatible safety.
- Rejection requires a reason and releases an active/consumed seat hold exactly once.
- Every successful transition appends previous status, new status, actor, reason, idempotency key, and timestamp.
- Confirmation increments `departures.confirmedSeats` in the same MongoDB transaction and rejects capacity races.
- Browser redirects cannot call the internal payment-confirmation hook.

## Admin endpoints

```text
POST /api/v1/admin/bookings/:bookingId/approve
POST /api/v1/admin/bookings/:bookingId/reject
```

Both endpoints require `Idempotency-Key`, `x-actor-id`, and the interim `x-actor-role: admin` contract until RH-08 supplies verified sessions/RBAC. Reject requires `{ "reason": "..." }`; approval accepts an optional reason.

## Integration boundary

Payment verification code must call `confirmBookingFromVerifiedPayment` only after the payment record has been authoritatively stored as `Verified`. Customer cancellation/refund processing remains MO-13.
