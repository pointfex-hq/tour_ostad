# Tour Ostad

Tour Ostad is a Bangladesh-focused tour discovery, booking, payment, and tour-management platform.

## Application

The full-stack Next.js application, including the frontend and backend API, lives in `tour-ostad-web/`. It uses the live API and MongoDB by default. Mock data is available only outside production when `NEXT_PUBLIC_USE_MOCK_API=true`.

## Run locally

Requirements: Node.js 22 or later, npm, and a reachable MongoDB instance (local MongoDB or MongoDB Atlas).

```bash
cd tour-ostad-web
nvm use
npm install
cp -n .env.example .env.local
```

Edit `.env.local` and configure `MONGODB_URI`, `MONGODB_DB_NAME`, and the secrets required for the features you use. Follow the comments in `.env.example`; never commit `.env.local` or share its credentials. Before running database commands, confirm the URI points to the intended development database.

Apply the MongoDB schema before starting the application:

```bash
npm run db:migrate
```

For a **fresh development database only**, you can create initial Admin, Staff, and Customer accounts:

```bash
npm run db:seed-accounts
```

Generated account passwords are written to the ignored `.env.local` file. Do not run this against a production database.

Start the application:

```bash
npm run dev
```

Open `http://localhost:3000`.

## Checks

Run these from `tour-ostad-web/`:

```bash
npm run typecheck
npm test
npm run build
```

## Project references

- `UI UX design/Tour_Ostad_UI_UX_Backend_Handoff.md`
- `tour-ostad-web/docs/Frontend_Backend_Integration.md`
- `tour-ostad-web/docs/Sifat_Implementation_Checklist.md`
- `UI UX design/Sifat_Tour_Ostad_Task_Plan.md`

The accepted UI/UX reference and project source documents are in `UI UX design/` and `Reference/`.
