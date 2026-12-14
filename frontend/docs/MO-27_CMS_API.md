# MO-27 CMS API

MO-27 implements the spreadsheet scope of banners, FAQ, and terms with public reads and admin writes. It follows the frontend integration map without changing that document.

## Endpoints

- `GET /api/v1/cms/public/:slug?lang=en|bn` returns only published content inside its optional display interval.
- `GET /api/v1/admin/cms` lists CMS records with type, status, language, and pagination filters.
- `POST /api/v1/admin/cms` creates draft or publishable CMS content.
- `GET /api/v1/admin/cms/:slug?lang=en|bn` returns the current record and version history.
- `PATCH /api/v1/admin/cms/:slug?lang=en|bn` writes the next version and retains the prior version snapshot.

## Rules

- Draft and archived content never appear in public reads.
- Expired or not-yet-active scheduled content is omitted publicly.
- Banner publication requires at least one approved media ID and meaningful alt text.
- Target links must be internal paths or HTTPS URLs.
- CMS copy is plain text; HTML is rejected to prevent unsafe rich content.
- Slug and language uniquely identify a content record.
- Optimistic version matching prevents concurrent edits from silently overwriting each other.
- Admin reads/writes use the interim admin header guard until RH-08 supplies verified session/RBAC middleware.
- All admin writes create sanitized audit events.

Media upload/storage is not included. MO-27 references approved media IDs; MO-08 owns Cloudinary upload and private-media policy. Cancellation/refund policy copy remains draft-only until O-03 is approved.
