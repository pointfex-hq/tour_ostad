// RH-01: Centralized, env-based server configuration.
// All backend code reads runtime config from here — never from
// process.env directly — so staging/production differ by env only.

export type AppEnv = {
  appName: string;
  appBaseUrl: string;
  appVersion: string;
  nodeEnv: string;
  mongodbUri: string | null;
  mongodbDatabase: string;
  guestLookupTokenSecret: string | null;
  accessTokenSecret: string | null;
  contactKey: string | null;
  emailCredentialEncryptionKey: string | null;
  paymentCredentialEncryptionKey: string | null;
  cloudinaryCloudName: string | null;
  cloudinaryApiKey: string | null;
  cloudinaryApiSecret: string | null;
  logLevel: 'debug' | 'info' | 'warn' | 'error';
};

function optional(name: string, value: string | undefined): string | null {
  void name;
  return value ?? null;
}

let cached: AppEnv | null = null;

export function getEnv(): AppEnv {
  if (cached) return cached;
  const level = process.env.LOG_LEVEL ?? 'info';
  cached = {
    appName: 'tour-ostad',
    appBaseUrl: process.env.APP_BASE_URL ?? 'http://localhost:3000',
    appVersion: process.env.APP_VERSION ?? '0.1.0',
    nodeEnv: process.env.NODE_ENV ?? 'development',
    // Optional here on purpose: liveness (RH-01) must not fail just because
    // the database is not configured yet. RH-02 enforces presence when it
    // actually opens the MongoDB connection.
    mongodbUri: optional('MONGODB_URI', process.env.MONGODB_URI),
    mongodbDatabase: process.env.MONGODB_DB_NAME ?? 'tour_ostad',
    guestLookupTokenSecret: optional('GUEST_LOOKUP_TOKEN_SECRET', process.env.GUEST_LOOKUP_TOKEN_SECRET),
    accessTokenSecret: optional('ACCESS_TOKEN_SECRET', process.env.ACCESS_TOKEN_SECRET),
    contactKey: optional('CONTACT_ENCRYPTION_KEY', process.env.CONTACT_ENCRYPTION_KEY),
    emailCredentialEncryptionKey: optional(
      'EMAIL_CREDENTIAL_ENCRYPTION_KEY',
      process.env.EMAIL_CREDENTIAL_ENCRYPTION_KEY,
    ),
    paymentCredentialEncryptionKey: optional(
      'PAYMENT_CREDENTIAL_ENCRYPTION_KEY',
      process.env.PAYMENT_CREDENTIAL_ENCRYPTION_KEY,
    ),
    cloudinaryCloudName: optional('CLOUDINARY_CLOUD_NAME', process.env.CLOUDINARY_CLOUD_NAME),
    cloudinaryApiKey: optional('CLOUDINARY_API_KEY', process.env.CLOUDINARY_API_KEY),
    cloudinaryApiSecret: optional('CLOUDINARY_API_SECRET', process.env.CLOUDINARY_API_SECRET),
    logLevel: ['debug', 'info', 'warn', 'error'].includes(level)
      ? (level as AppEnv['logLevel'])
      : 'info',
  };
  return cached;
}

/** Test-only escape hatch: reset the cached config between tests. */
export function resetEnvCache(): void {
  cached = null;
}
