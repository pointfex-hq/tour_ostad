# MO-25 Notification Log and Retry API

MO-25 gives administrators a privacy-conscious delivery log and a bounded manual retry action for failed notifications.

## Endpoints

### `GET /api/v1/admin/notifications`

Admin-only, newest-first log with `status`, `channel`, `templateKey`, `subjectType`, `from`, `to`, `page`, and `pageSize` filters. Email destinations are masked in responses. The response reports delivery state, safe provider error details, attempt count, maximum attempts, and retry eligibility.

### `POST /api/v1/admin/notifications/:notificationId/retry`

Returns a failed notification to the durable queue without changing its attempt count. The queue worker increments the count when it claims the next attempt. A notification can be retried while its attempt count is below three. At three failed attempts it remains terminally `Failed` and the endpoint returns `409 CONFLICT`.

Both endpoints require the interim `x-actor-role: admin` and `x-actor-id` headers until RH-08 replaces the header contract with verified session/RBAC middleware. Reads and retry actions are audited.

## Scope boundary

- MO-25 does not add MO-24 business-event triggers.
- It does not choose or configure the O-07 email/SMS/WhatsApp provider.
- A provider delivery failure remains isolated from the original booking/payment transaction.
- Live verification requires MongoDB plus the provider worker configured by MO-23/O-07.
