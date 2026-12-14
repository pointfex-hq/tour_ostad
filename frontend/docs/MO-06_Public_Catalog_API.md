# MO-06 — Public Catalog API

MO-06 replaces the `/catalog` mock-data read with a public, filterable package endpoint while preserving the existing frontend field names.

## Endpoint

```text
GET /api/v1/packages
```

The response uses the shared envelope. `data` is the card array; `meta` contains `page`, `pageSize`, `total`, `totalPages`, and `correlationId`.

## Filters

| Query | Contract |
| --- | --- |
| `q` | Case-insensitive English/Bengali title, destination, and description search. |
| `destination` | Case-insensitive exact destination. |
| `minPrice`, `maxPrice` | Exact BDT integer range. |
| `durationMin`, `durationMax` | Duration-day range. |
| `departureFrom`, `departureTo` | ISO date range for the next published/scheduled departure. |
| `difficulty` | `easy`, `moderate`, or `challenging`. |
| `sort` | `recommended`, `price_asc`, `price_desc`, `duration_asc`, `departure_asc`, or `newest`. |
| `page`, `pageSize` | One-based pagination; maximum page size is 100. |
| `lang` | `en` or `bn`; Bengali falls back to English when localized content is absent. |

Frontend compatibility aliases are accepted:

- `type=easy|moderate|challenging|All trip styles` maps to `difficulty`.
- `duration=Any duration|1-2 days|3-4 days` maps to duration ranges.
- Existing human-readable sort labels map to canonical sort values.

The current UI labels `Mountains`, `Beach`, and `Green and wild` are presentation categories that do not exist in the MongoDB package schema. The frontend should map them to a supported backend filter rather than sending an invented database value.

## Public data rules

- The database match always enforces package status `Published`; callers cannot override it.
- Only `Published` or `Scheduled` future departures contribute the next departure.
- Explicit departure-date filters exclude packages without a matching departure.
- Availability uses the shared MO-05 calculation and ignores expired active holds even before TTL cleanup.
- Only approved, public image assets may become a cover URL.
- Cloudinary URLs use `f_auto,q_auto,w_900` when `CLOUDINARY_CLOUD_NAME` is configured; otherwise the URL is `null` with a safe title-based alt fallback.
- Public responses are rate-limited and receive a short CDN cache policy.

No MongoDB account is needed for contract tests. Live query-plan and data verification requires MO-01 schema installation plus MO-02 seed data in a local or Atlas development database.
