# MO-29 Customer Management API

MO-29 adds the admin-only customer list, customer detail with booking history, and block/unblock actions required by the frontend handoff. Every route validates the RH-08 access token, active database session, active user, and stored `Admin` role.

## Endpoints

- `GET /api/v1/admin/customers?q=&status=&page=&pageSize=`
- `GET /api/v1/admin/customers/:customerId?bookingPage=&bookingPageSize=`
- `POST /api/v1/admin/customers/:customerId/block`
- `POST /api/v1/admin/customers/:customerId/unblock`

Block and unblock requests require:

```json
{ "reason": "Reviewed by account operations" }
```

## Security and behavior

- Only accounts with the stored `Customer` role appear in customer results.
- Responses use explicit DTOs and never expose password hashes, normalized lookup fields, auth tokens, booking contact snapshots, or payment transaction identifiers.
- Booking history is paginated and includes the package summary and latest payment status.
- Blocking is allowed only from `Active`; unblocking is allowed only from `Blocked`.
- Blocking and active refresh-session revocation occur in the same MongoDB transaction.
- Accounts with any privileged role cannot be blocked through customer management.
- Successful block/unblock actions and denied access attempts are audited.
- Responses are `no-store` and use the shared API envelope, CORS, correlation ID, and rate-limit behavior.

## Live verification

Run the list/detail flow and concurrent block/unblock attempts against Atlas or a local MongoDB replica set. Verify that a blocked customer's existing refresh session is rejected, a new login is denied while blocked, and a restored customer must authenticate again because revoked sessions remain revoked.
