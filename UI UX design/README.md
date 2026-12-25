# Tour Ostad UI/UX Design Prototype

This folder contains the first complete visual and interaction prototype for the Tour Ostad platform.

## Visual direction

The design is based on the supplied `Reference/Frontend.png`, `Reference/Logo.png`, and `Reference/Cover.png` assets:

- Sky blue, turquoise, cloud white, and amber-red accent palette
- Expressive rounded display type paired with a clean sans-serif body font
- Friendly rounded cards, soft shadows, generous white space, and travel-postcard energy
- Minimal, professional layouts with playful travel details rather than generic AI-generated decoration
- Bangladesh-first language and currency conventions, with English/Bengali switching represented in the header

## Included experiences

- Homepage / discovery
- Tour catalog with search and filters
- Tour detail and itinerary page
- Booking modal with seat hold and review/payment progression
- SSLCommerz hosted-payment UX and manual TrxID fallback states
- Account, My Bookings, profile, guest lookup, cancellation, and refund states
- Sign in, registration, and password recovery entry states
- About, Contact, FAQ, and Terms pages
- Admin operations dashboard
- Staff / guide field portal with checklist, manifest, checkpoint, and incident actions
- Responsive mobile, tablet, and desktop layouts

## Running locally

Open `index.html` directly, or serve the folder with a static server:

```bash
python3 -m http.server 4173
```

Then visit `http://localhost:4173`.

## Prototype interactions

- Top navigation switches between major public screens.
- Tour cards open a tour-detail view.
- “Choose this story” opens the booking flow modal.
- Booking modal progresses through seat-hold and payment states.
- Catalog search and trip-style filters update the visible cards.
- Admin and staff screens are available through `#admin` and `#staff` or by calling `render('admin')` / `render('staff')` in the browser console.
- Buttons provide toast feedback for important actions.

## Implementation handoff notes

The prototype is intentionally buildless HTML/CSS/JavaScript so the team can review the UI quickly. The route and component boundaries should map into the confirmed Next.js structure from the Technical Documentation:

- Public routes: home, catalog, tour details, contact, FAQ, policies
- Auth routes: sign in, registration, verification, reset password
- Customer routes: account, bookings, checkout, payment status, receipts
- Admin routes: dashboard, bookings, departures, CMS, refunds, reports
- Staff routes: assigned tours, manifest, attendance, checkpoints, incidents

The next engineering pass should replace demo state with the shared API client, server-authoritative booking/payment state, MongoDB data, Cloudinary media, and the SSLCommerz adapter.
