# Tour Ostad Frontend

This folder is Sifat's production-oriented frontend workspace for the Tour Ostad project. It preserves the accepted visual direction from `../UI UX design/` while organizing the work into a Next.js App Router structure that backend developers can merge against.

## Run locally

Use Node.js 22 LTS or newer.

```bash
nvm use 22
npm install
cp .env.example .env.local
docker compose --profile local-db up -d
npm run db:migrate
npm run dev
```

The local MongoDB container binds to `127.0.0.1:27017` and stores data in a named Docker volume. The migration creates the database collections and indexes without dropping existing data. Do not remove the volume unless you intend to delete the local database.

The app uses the backend by default. Set `NEXT_PUBLIC_USE_MOCK_API=true` only for local, non-production UI review with mock data; production always uses the backend. Configure the required local secrets in `.env.local` before testing authenticated routes or encrypted email credentials. See [DEPLOY.md](./DEPLOY.md) for the full setup and production checklist.

Open `http://localhost:3000`.

## Important files

- `app/` - frontend routes and page screens.
- `components/` - shared header, footer, cards, and booking components.
- `lib/types.ts` - shared frontend domain types.
- `lib/mock-data.ts` - local review data.
- `lib/api-client.ts` - one integration boundary for backend calls.
- `lib/notifications/` - durable email queue, Gmail SMTP adapter, and encrypted sender settings.
- `docs/API_Documentation.md` - API usage, response conventions, and connection checks.
- `docs/Frontend_Backend_Integration.md` - route-to-API connection map.
- `DEPLOY.md` - database, secret, SMTP, and worker setup.
- `Sifat_Implementation_Checklist.md` - task status and remaining work.
- `public/assets/` - accepted Tour Ostad imagery.

## Design rules

- Keep the accepted turquoise, sky, red, amber, white, and ink palette.
- Use rounded cards, generous whitespace, expressive headings, and clean body text.
- Keep motion subtle: hero text rises in once, the logo floats gently, and cards lift on hover.
- Respect reduced-motion preferences when expanding the production animation layer.
- Keep all async states explicit: loading, empty, error, success, pending, limited, and sold out.

## Backend merge rule

Backend developers should implement the paths in `docs/Frontend_Backend_Integration.md` without renaming existing resource meanings. If a route must change, update the API client and the documentation in the same pull request so frontend/backend branches remain mergeable.
