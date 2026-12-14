# MO-24 Notification Event Triggers

MO-24 maps booking, payment, refund, and reminder domain events to the notification queue created by MO-23/MO-25. Notification failures are isolated from the booking and payment operations, and deterministic event IDs make every trigger safe to replay.

## Trigger map

| Domain event | Template | Delivery | Integration |
| --- | --- | --- | --- |
| Booking submitted | `booking.submitted` | Email + logged-in user InApp | Booking submit route |
| Booking confirmed | `booking.confirmed` | Email + logged-in user InApp | Admin approval and verified-payment confirmation |
| Booking rejected | `booking.rejected` | Email + logged-in user InApp | Admin rejection route |
| Payment verified | `payment.success` | Email + logged-in user InApp | Verified-payment confirmation hook |
| Payment rejected | `payment.failure` | Email + logged-in user InApp | `queuePaymentStatusNotifications` for the payment flow |
| Refund processed | `refund.processed` | Email + logged-in user InApp | `queueRefundStatusNotifications` for the refund flow |
| Refund rejected | `refund.rejected` | Email + logged-in user InApp | `queueRefundStatusNotifications` for the refund flow |
| Tour reminder (3 days / 1 day) | `tour.reminder` | Logged-in user InApp | Scheduled reminder command |

Payment and refund trigger functions read the authoritative stored status before choosing a template. Their owning routes/services can call the exported function after committing the status change.

## Idempotency

Each queue item uses a deterministic event ID, for example:

- `booking:<bookingId>:submitted`
- `payment:<paymentId>:verified`
- `refund:<refundId>:processed`
- `reminder:<bookingId>:<departureId>:3d`

Unique indexes protect both email (`eventId`, recipient email, channel) and in-app (`eventId`, recipient user, channel) deliveries.

## Reminder runner

Run the reminder scan from a scheduler at least hourly:

```powershell
npm run notifications:reminders
```

The scan processes confirmed bookings whose scheduled/published departure enters the 3-day or 1-day window. Re-running the same window is safe.

## Provider boundary

Email remains queued through the existing provider-neutral worker. Tour reminders use InApp delivery until an approved SMS/WhatsApp provider and credentials are configured; no provider-specific dependency is introduced by MO-24.

Live validation needs the normal MongoDB connection (`MONGODB_URI` and database name) and the database migration/seed applied before running the scheduler.
