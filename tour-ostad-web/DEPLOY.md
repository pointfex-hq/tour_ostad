# Deployment and database setup

## Local development

Requirements: Node.js 22+, npm, and Docker Compose.

```bash
cp .env.example .env.local
docker compose --profile local-db up -d
npm install
npm run db:migrate
npm run dev
```

The Compose file starts MongoDB only and binds it to localhost. `db:migrate` creates or updates the collections and indexes in `MONGODB_DB_NAME`; it does not drop existing collections or documents. `db:seed` is only for local/test environments.

Set `ACCESS_TOKEN_SECRET`, `GUEST_LOOKUP_TOKEN_SECRET`, `CONTACT_ENCRYPTION_KEY`, `EMAIL_CREDENTIAL_ENCRYPTION_KEY`, and `PAYMENT_CREDENTIAL_ENCRYPTION_KEY` to independent random values for authenticated routes and encrypted fields. For example, generate a 32-byte hex value with `openssl rand -hex 32`, then place it only in the ignored `.env.local` file or a secret manager.

## MongoDB Atlas (cloud)

1. In MongoDB Atlas, create or select a project and cluster.
2. Under **Security → Database Access**, create a database user with a strong password. Grant it `readWrite` access to the `tour_ostad` database. This is a database user, not your Atlas website login.
3. Under **Security → Network Access**, add the IP address of the machine running this app. For deployment, allow the app host's outbound IP addresses. Avoid `0.0.0.0/0` except for temporary troubleshooting.
4. In the cluster, choose **Connect → Drivers → Node.js** and copy the connection string. Replace the username/password placeholders with the database user's credentials. URL-encode special characters in the username or password (for example, `@` becomes `%40`).
5. In the `tour-ostad-web` directory, copy `.env.example` to `.env.local` if you have not already. Set the Atlas URI and database name:

   ```dotenv
   MONGODB_URI=mongodb+srv://<database-user>:<url-encoded-password>@<cluster-host>/tour_ostad?retryWrites=true&w=majority
   MONGODB_DB_NAME=tour_ostad
   NEXT_PUBLIC_USE_MOCK_API=false
   ```

   Keep the real URI only in `.env.local` or a deployment secret manager. Never put it in frontend code, commit it, or send it in chat. Restart the Next.js server after changing environment variables.
6. Check the connection without changing the database:

   ```bash
   npm run db:check
   ```

   A successful check prints `MongoDB connection OK`. Then install/update the app's collections and indexes:

   ```bash
   npm run db:migrate
   ```

   If Atlas rejects the connection, verify the database username/password, password URL encoding, cluster host, and Network Access IP list. `db:migrate` also requires the database user's schema permissions.
7. For Gmail settings, separately set `ACCESS_TOKEN_SECRET` and `EMAIL_CREDENTIAL_ENCRYPTION_KEY` in `.env.local` (generate independent 32-byte hex values with `openssl rand -hex 32`). Start the app, sign in with a server-backed Admin account, then save the Gmail sender/app password in **Workspace settings → Gmail notifications**. MongoDB credentials and Gmail credentials are separate.
8. For SSLCommerz, set `PAYMENT_CREDENTIAL_ENCRYPTION_KEY` to an independent 32-byte hex value (for example, generate it with `openssl rand -hex 32`), set `APP_BASE_URL` to the public HTTPS address, and run `npm run db:migrate`. Sign in as Admin, open **Workspace settings**, enter the Store ID/password supplied by the merchant, leave the mode on **Sandbox**, enable checkout, and save. The merchant password is encrypted in MongoDB and never returned to the browser. Do not put merchant credentials in frontend or public environment variables.

The checkout sends amounts from the saved booking (never from browser totals), redirects to SSLCommerz Hosted Checkout, and validates browser returns/IPNs against SSLCommerz's server validation API before marking payment verified. Test a complete booking/payment/return cycle in Sandbox before explicitly switching to Live. Keep credentials and mode unchanged while payment attempts are pending. `APP_BASE_URL` must be the publicly reachable HTTPS application URL for provider callbacks in deployed environments.

## Runtime configuration

Configure these values in the deployment secret manager or environment settings. Do not commit credentials or production `.env` files.

| Variable | Purpose |
| --- | --- |
| `MONGODB_URI` | MongoDB connection string for the environment. |
| `MONGODB_DB_NAME` | Database name; defaults to `tour_ostad`. |
| `APP_BASE_URL` | Public app URL used in verification and invitation links. |
| `NEXT_PUBLIC_USE_MOCK_API` | Set to `true` only for local, non-production mock mode. Unset or `false` uses the backend; production ignores `true` and always uses live APIs. |
| `ACCESS_TOKEN_SECRET` | Access-token signing key; use an independent random value. |
| `GUEST_LOOKUP_TOKEN_SECRET` | Guest booking lookup token key; use an independent random value. |
| `CONTACT_ENCRYPTION_KEY` | 32-byte hex key for encrypted emergency contacts. |
| `EMAIL_CREDENTIAL_ENCRYPTION_KEY` | 32-byte hex key for encrypting the Gmail app password stored in MongoDB. |
| `PAYMENT_CREDENTIAL_ENCRYPTION_KEY` | Independent 32-byte hex key for encrypting the Admin-managed SSLCommerz Store Password in MongoDB. |
| `ALLOWED_ORIGINS` | Optional comma-separated browser origins allowed by the API. |
| `CLOUDINARY_CLOUD_NAME` | Cloudinary cloud name used for media delivery and package image uploads. |
| `CLOUDINARY_API_KEY`, `CLOUDINARY_API_SECRET` | Server-only credentials required for signed package image uploads; never expose with a `NEXT_PUBLIC_` prefix. |
| `ADMIN_WORKSPACE_KEY`, `STAFF_WORKSPACE_KEY` | Optional legacy fallback keys. Admin-managed database keys take precedence and are stored as salted Scrypt hashes. |
| `LOG_LEVEL`, `APP_VERSION` | Server logging level and release identifier. |

Use independent values for every environment. Keep each encryption key the same across all application instances that access that environment's settings. If an encryption key is lost or changed, existing encrypted credentials cannot be decrypted; restore the original key or replace the credential in Admin settings.

Direct package image uploads require all three Cloudinary variables. Set the cloud name, API key, and API secret in `.env.local` or the deployment secret manager. The server signs each upload, restricts it to the package image folder, and stores the approved asset metadata in MongoDB; the browser never receives the API secret. Images must be JPEG, PNG, WebP, or AVIF and no larger than 5 MB.

If Cloudinary is unavailable or not configured, image uploads show an error and must be retried after Cloudinary is configured. The app does not use a stock-photo provider as an upload fallback.

Legacy workspace access keys can be created or rotated in **Admin → Workspace settings → Workspace access keys** after signing in with a server-backed Admin account. Each key must be at least 24 characters. The raw key is shown only while entering it; MongoDB stores a salted Scrypt hash, and the API never returns the raw value. A database-managed key overrides its matching environment fallback.

## MongoDB migration

Before deploying a schema change, take the normal database backup/snapshot and coordinate the production migration with DevOps. Then deploy the code and run:

```bash
npm run db:migrate
```

The installer is idempotent and updates validators/indexes without dropping collections. Do not run `db:seed` against production.

## Initial login accounts

After migration, create one initial Admin, Staff, and Customer account with:

```bash
npm run db:seed-accounts
```

The command creates only these three active login accounts and their roles; it does not add demo bookings or tours. It refuses to overwrite an existing account. Set `INITIAL_ADMIN_EMAIL`, `INITIAL_STAFF_EMAIL`, and `INITIAL_CUSTOMER_EMAIL` in `.env.local` to choose different login names before running. When password variables are blank, the command generates strong passwords and writes them to the ignored `.env.local` file. Keep that file private and use the matching `INITIAL_*_EMAIL` and `INITIAL_*_PASSWORD` values on the login page. Do not use this bootstrap command for routine account creation.

Supplied bootstrap passwords must be 8-128 characters to match the authentication contract. Use unique, strong passwords, especially for the Admin account.

## Gmail notification delivery

1. Enable 2-step verification for the Gmail account and create a Gmail app password.
2. Set `EMAIL_CREDENTIAL_ENCRYPTION_KEY` on the application and worker runtime. Generate it as 32 random bytes encoded in hex; never use the Gmail password as the encryption key.
3. Sign into the admin panel with a server-backed admin session, open **Workspace settings → Gmail notifications**, enter the sender email and app password, save, then send a test email. The email settings panel uses the secure backend API even when the rest of the frontend is in mock mode; MongoDB and the server encryption key are still required.
4. Schedule `npm run notifications:deliver` in a worker/cron environment at least once per minute. It processes up to 100 queued messages per run. Keep the worker's Mongo URI, database name, and encryption key aligned with the application.
5. Monitor the command's aggregate sent/failed/skipped counts and the admin notification log. Failures are recorded without logging SMTP credentials or message contents. Failed messages can be retried through the existing notification retry workflow.

Email messages remain in the durable MongoDB queue until a valid sender configuration is available. The settings panel can also process up to 100 queued messages immediately. Gmail app passwords are normalized to remove display spaces before SMTP authentication.

## Release checks

```bash
npm run typecheck
npm test
npm run build
```
