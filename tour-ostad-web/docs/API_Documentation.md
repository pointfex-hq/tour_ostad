# Tour Ostad API

The API is served by the same Next.js application as the frontend; there is no
separate backend host in the local setup. All versioned endpoints use
`/api/v1` as their base path.

## Live API reference

The machine-readable OpenAPI 3.0 specification is served by the running app:

```text
GET /api/v1/openapi
```

For local development, open
[`http://localhost:3000/api/v1/openapi`](http://localhost:3000/api/v1/openapi).
Import this JSON URL into Swagger UI or Postman to browse and exercise the
documented operations. The spec is maintained in
[`lib/server/openapi.ts`](../lib/server/openapi.ts) and served by
[`app/api/v1/openapi/route.ts`](../app/api/v1/openapi/route.ts).

The frontend-to-endpoint mapping is in
[`Frontend_Backend_Integration.md`](./Frontend_Backend_Integration.md).

## Base URL and examples

For local development, use `http://localhost:3000` as the application origin:

```bash
curl -i http://localhost:3000/api/v1/health
curl -i 'http://localhost:3000/api/v1/packages?page=1&pageSize=3'
curl -sS http://localhost:3000/api/v1/openapi
```

For deployment, replace the local origin with the deployed application origin.
Keep API requests same-origin where possible; browser sessions use HttpOnly
cookies.

## Health and database checks

`GET /api/v1/health` is a liveness check for the Next.js/API process. Its
`mongodb` field reports whether `MONGODB_URI` is configured; it does **not**
ping MongoDB. Verify the actual database connection separately from the project
directory:

```bash
npm run db:check
```

The command runs a read-only MongoDB ping and prints `MongoDB connection OK`
when the configured database is reachable. `npm run db:migrate` is a separate,
write operation that installs the collections and indexes.

## Response conventions

Successful JSON API responses normally use this envelope:

```json
{
  "data": {},
  "meta": {
    "correlationId": "request-correlation-id"
  }
}
```

Paginated operations may also include `page`, `pageSize`, `total`, and
`totalPages` in `meta`. Some authentication responses return `requestId` in
their metadata. Payment-provider callbacks and preflight requests can return
redirect or empty responses rather than the JSON envelope.

Errors use this shape:

```json
{
  "error": {
    "code": "VALIDATION_ERROR",
    "message": "The request is invalid.",
    "fields": {
      "email": "Enter a valid email address."
    },
    "correlationId": "request-correlation-id"
  }
}
```

The common error codes are `VALIDATION_ERROR` (422), `UNAUTHORIZED` (401),
`FORBIDDEN` (403), `NOT_FOUND` (404), `CONFLICT` (409), `RATE_LIMITED` (429),
and `SERVICE_ERROR` (503). Use the response's `correlationId` when reporting an
unexpected error.

## Authentication and request headers

- Login and refresh operations set the HttpOnly `tour_ostad_session` and
  `to_refresh` cookies. The frontend API client sends same-origin requests with
  credentials and can refresh an expired session when configured to do so.
- On the Admin profile page, `PATCH /me` requires `currentPassword` for profile
  detail and photo changes. `POST /me/change-password` also verifies the
  current password before changing it.
- Admin settings updates (`PUT /admin/settings/sslcommerz`,
  `/admin/settings/company`, `/admin/settings/email`, and
  `/admin/settings/workspace-keys`) require `currentPassword` in the JSON body.
  Settings reads do not require password re-entry.
- Protected operations enforce their customer, staff, or administrator access
  on the server. Hiding a screen in the frontend does not grant or replace
  authorization.
- Send JSON request bodies with `Content-Type: application/json`. File uploads
  use `multipart/form-data`; allow the HTTP client to set its multipart
  boundary.
- Operations that change booking/payment state may require an
  `Idempotency-Key`. Check that operation's OpenAPI entry for whether it is
  required and its accepted format.
- `X-Correlation-Id` may be sent to correlate a request with server logs.
- Cross-origin browser access is restricted to configured `ALLOWED_ORIGINS`
  and `APP_BASE_URL` origins. Same-origin access is the recommended setup.

## Endpoint groups

The OpenAPI reference is the source of truth for operation methods, parameters,
request bodies, and responses. It currently groups operations for:

- Health and public content/catalog: `/health`, `/packages`,
  `/packages/{slug}`, `/departures/{departureId}/availability`,
  `/cms/public/{slug}`, `/traveller-stories`, `/company/contact`, `/contact`,
  and `/custom-tours`.
- Authentication and account: `/auth/*`, `/me`, `/me/saved-tours`, and
  `/me/change-password`.
- Bookings and payments: customer-owned `GET /bookings` and `GET /payments`,
  `/bookings/*` and `/payments/*`, including guest
  lookup and SSLCommerz callbacks.
- Admin: `/admin/*` for bookings, packages, departures, customers, staff,
  reports, CMS, contact inquiries, notifications, history, and settings.
- Staff and operations: `/staff/*`, `/departures/*`, `/tasks`, `/announcements`,
  `/incidents`, and `/participants/*`.

Admin staff management assigns team members to individual scheduled departures
through `POST /admin/departures/{departureId}/assignments`; the
`GET /admin/staff/{staffId}/assignments` endpoint lists current and historical
assignments. Upcoming assignments can be cancelled with `DELETE` on the same
departure assignments endpoint. Staff assignment lists, task status, tour
itineraries, manifest, checkpoints, incidents, and in-app notification read
state are scoped to the authenticated staff account and its assigned departures.

The frontend route-to-API mapping and persistence notes are documented in
[`Frontend_Backend_Integration.md`](./Frontend_Backend_Integration.md).

`GET /api/v1/company/contact` is public and returns only the configured company
name, support email, and support phone used by the public-site footer. The
Admin-only company settings endpoint continues to protect operational values
such as the booking hold duration.
