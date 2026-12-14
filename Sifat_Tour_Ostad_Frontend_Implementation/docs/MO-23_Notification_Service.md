# MO-23 Notification Service

MO-23 provides the provider-neutral notification foundation required by SRS section 5.6 and Appendix D. It deliberately keeps business event triggers in MO-24 and admin retry/log APIs in MO-25.

## Included

- Appendix D event inventory and English/Bangla template variants.
- MongoDB template seeding with idempotent upserts.
- Durable email queue records with one logical dispatch per event, recipient, and channel.
- Plain-text template rendering that fails before enqueue when a required variable is missing.
- Atomic queue claiming and a bounded batch processor.
- Stable `EmailSender` adapter boundary with provider message IDs and safe failure codes.
- Email normalization, guest-recipient support, and provider-independent delivery tests.

SMS and WhatsApp entries remain catalog metadata only. They are not enabled because O-07 has not approved a provider or channel configuration. The tour-reminder and SMS-only internal paths therefore remain pending O-07.

## Queue flow

1. A future MO-24 event handler calls `queueEmailNotification` after its business write succeeds.
2. The service resolves an active MongoDB template, falling back to the matching built-in template during bootstrap.
3. The rendered message is inserted with `Queued` status. The unique event/recipient/channel index makes repeated enqueue calls idempotent.
4. A deployment scheduler or queue runner calls `processQueuedEmails` outside the booking/payment request.
5. The worker atomically changes one item to `Sending`, invokes the injected `EmailSender`, and records `Sent` or `Failed`.

Provider failure does not roll back or throw into the original booking/payment flow because delivery runs asynchronously. MO-25 will add bounded retry policy, retry controls, and the admin failure list.

## Provider handoff

The O-07-selected provider must implement:

```ts
interface EmailSender {
  send(message: {
    to: string;
    subject: string;
    text: string;
    idempotencyKey: string;
  }): Promise<{ providerMessageId: string | null }>;
}
```

Provider API keys and the verified sender identity must remain server-only environment configuration. MO-23 cannot be marked live-delivery complete until the provider, sender identity, deployment worker, and staging delivery are approved and verified.
