# Tour Ostad - Sifat Frontend Implementation

This folder is Sifat's production-oriented frontend workspace for the Tour Ostad project. It preserves the accepted visual direction from `UI UX design/` while organizing the work into a Next.js App Router structure that backend developers can merge against.

## Run locally

Use Node.js 22 LTS or newer. This workspace has Node `22.22.0` installed through nvm.

```bash
npm install
npm run dev
```

If the shell still reports Node 18, activate the installed version first:

```bash
source /home/sifatmazib/.nvm/nvm.sh
nvm use 22
```

Open `http://localhost:3000`.

The current default uses mock data so the visual frontend can be reviewed before the backend branch is ready. Set `NEXT_PUBLIC_USE_MOCK_API=false` after the backend API is available.

## Important files

- `app/` - frontend routes and page screens.
- `components/` - shared header, footer, cards, and booking components.
- `lib/types.ts` - shared frontend domain types.
- `lib/mock-data.ts` - local review data.
- `lib/api-client.ts` - one integration boundary for backend calls.
- `docs/Frontend_Backend_Integration.md` - route-to-API connection map.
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
