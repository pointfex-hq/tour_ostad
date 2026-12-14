# MO-15 Coupon and Promotion API

## Endpoints

```text
GET   /api/v1/admin/coupons
POST  /api/v1/admin/coupons
PATCH /api/v1/admin/coupons/:couponId
POST  /api/v1/bookings/:bookingId/coupon
```

Admin routes use the existing interim admin actor contract until RH-08 provides verified sessions/RBAC. Booking coupon application requires the original booking `Idempotency-Key`, which also proves possession of the pending booking draft.

## Enforced rules

- Codes are normalized to uppercase and unique.
- One coupon can be redeemed per booking.
- Fixed and percentage discounts use exact integer BDT calculations.
- Percentage values cannot exceed 100; maximum-discount caps are supported.
- Active status, validity window, package applicability, minimum subtotal, global usage limit, and per-customer limit are enforced server-side.
- Guest customer limits use a one-way hash of the normalized booking email; raw email is not copied into redemption records.
- Coupon usage and booking price are updated inside one MongoDB transaction.
- Invalid coupons leave the standard booking price unchanged.
- MO-11 submission recalculates prices and revalidates the coupon. A coupon that is no longer eligible is removed and the standard total is preserved.

## Pending live checks

Run simultaneous last-redemption, per-customer race, duplicate-idempotency, expiry-at-submission, and package-restriction cases against Atlas or a local replica set.
