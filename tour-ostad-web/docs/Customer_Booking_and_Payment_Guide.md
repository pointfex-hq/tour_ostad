# Customer booking and payment guide

This guide describes the Tour Ostad customer booking and payment experience. It covers the current customer interface and the approved payment handoff. Payment options and availability depend on the deployed configuration.

## Book a tour

1. Open a published tour and review the departure shown in its booking section. If the deployed page offers a departure picker, select your date. Set traveller counts and enter the lead contact's name, email, and mobile number; the booking form requires at least one adult. Check the dates, meeting point, group size, and displayed availability before continuing.
2. The server rechecks availability and creates the seat hold. If successful, continue to checkout, review the booking reference, tour, travel dates, traveller counts, and fare breakdown, then enter each traveller's name as it appears on their ID. Infants are shown as free in the current interface. The server is authoritative for seat availability, discounts, and the final amount; a displayed browser total is only a preview.
3. Select **Pay with SSLCommerz** while the seat hold is active. The application submits participant details and creates a payment attempt before redirecting to SSLCommerz Hosted Checkout. The interface displays the hold countdown. If it expires, availability must be checked again before attempting payment. Do not assume a seat remains reserved after expiry.

## Pay with SSLCommerz

1. On checkout, select **Pay with SSLCommerz**. The application creates a payment attempt and sends you to SSLCommerz Hosted Checkout when the payment service is available.
2. Choose from the payment methods shown by SSLCommerz and complete payment on its hosted page. Tour Ostad should not ask you to enter or share your card number, CVV, mobile banking PIN, or one-time password in a Tour Ostad form.
3. Return to Tour Ostad and read the status message. A browser return by itself does not confirm payment. Payment is confirmed only after the server verifies the gateway notification and transaction details.

If you cancel checkout, the page says you can try again. If payment is under review, do not submit another payment while that attempt is being checked. If payment fails, use the available retry action only after checking the booking/payment status; a retry should create a new attempt and must not charge the previous attempt again.

## Manual mobile-banking payment (only when enabled)

The approved handoff allows a configured bKash, Nagad, or Rocket fallback. Use this route only when Tour Ostad or an authorized support representative provides the method, merchant number, exact amount, and submission instructions for your booking. Do not guess a merchant number or send money to a number from an old booking.

When the manual option and submission form are available:

1. Send the exact instructed amount using the displayed method and merchant details.
2. Submit the transaction ID (TrxID), sender mobile number, and amount. The TrxID is required and must be unique. A payment-proof screenshot may be attached if the form offers it, but it is optional.
3. Keep the booking reference and submitted TrxID. The payment should show **Pending Verification** while staff check it. Do not pay again just because verification is pending.
4. If the payment is rejected, read the reason shown and follow the displayed resubmission or support instructions. A duplicate-TrxID error means the same transaction cannot be submitted again as a new payment.

## Check the result

Payment states defined by the project are **Pending**, **Pending Verification**, **Verified**, **Rejected**, **Failed**, and **Refunded**. A verified payment can confirm a booking according to that tour's confirmation policy. Keep the booking reference for support enquiries.

### Current implementation limits

- The checked-in checkout page currently renders an SSLCommerz button only. A customer-facing manual TrxID form and configured merchant instructions were not present in the reviewed customer UI.
- The current payment page starts SSLCommerz but does not yet display a live payment-status history, retry/resubmit controls, or receipt download. The handoff describes these as API/integration work; availability must be confirmed in the deployed product.
- The current booking widget uses the first listed departure rather than a departure picker. It can use demo booking data when no active checkout data is available, and its displayed countdown is client-side. Live seat holds and payment outcomes require a working backend and gateway configuration.
- Sifat's planned booking/payment screenshots and notes were not present in the repository handoff. No screenshots are included here; capture approved production/staging screens after those flows are available.

Do not treat a demo booking, countdown, success message, or browser redirect as proof that a real booking or payment has been completed.
