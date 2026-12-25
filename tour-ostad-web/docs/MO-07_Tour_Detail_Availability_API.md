# MO-07 — Tour Detail and Availability APIs

MO-07 supplies the existing tour-detail and departure-picker frontend surfaces with published MongoDB data.

## Endpoints

```text
GET /api/v1/packages/:slug?lang=en|bn
GET /api/v1/departures/:departureId/availability
```

The detail endpoint returns:

- localized title/description with English fallback;
- approved public cover/gallery media;
- ordered, localized itinerary with optional media/location;
- inclusions, exclusions, FAQ, terms, and cancellation policy;
- future `Published`/`Scheduled` departures and exact adult/child/infant prices;
- live availability derived from capacity, confirmed seats, and unexpired active holds;
- approved review summary and the latest 20 approved reviews.

Draft/archived packages and non-public departures return `404` without leaking record state. Public reads use the shared envelope, correlation IDs, rate limiting, and CORS. Package detail has short CDN caching; live availability is explicitly `no-store`.

## Availability response

```json
{
  "departureId": "000000000000000000001777",
  "capacity": 12,
  "confirmedSeats": 8,
  "heldSeats": 2,
  "availableSeats": 2,
  "status": "limited",
  "priceTiers": { "adult": 8900, "child": 6900, "infant": 0 },
  "holdMinutes": 15
}
```

Availability is never accepted from the browser. Expired holds are excluded even before MongoDB TTL cleanup. `holdMinutes` documents the booking-hold handoff; MO-09 owns actual atomic hold creation.

`terms` and `cancellationPolicy` are optional, backward-compatible package fields. Existing MO-02 seed packages return `null` until content is supplied. MO-08 remains responsible for live Cloudinary upload credentials and private-media behavior.
