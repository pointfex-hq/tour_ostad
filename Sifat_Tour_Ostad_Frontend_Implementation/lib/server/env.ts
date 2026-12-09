// RH-01: Centralized, env-based server configuration.
// All backend code reads runtime config from here — never from
// process.env directly — so staging/production differ by env only.

export type AppEnv = {
  appName: string;
  appVersion: string;
  nodeEnv: string;
  mongodbUri: string | null;
  logLevel: 'debug' | 'info' | 'warn' | 'error';
};

function requiredInProduction(name: string, value: string | undefined): string | null {
  if (process.env.NODE_ENV === 'production' && !value) {
    throw new Error(`[RH-01] Missing required env var ${name} in production.`);
  }
  return value ?? null;
}

let cached: AppEnv | null = null;

export function getEnv(): AppEnv {
  if (cached) return cached;
  const level = process.env.LOG_LEVEL ?? 'info';
  cached = {
    appName: 'tour-ostad',
    appVersion: process.env.APP_VERSION ?? '0.1.0',
    nodeEnv: process.env.NODE_ENV ?? 'development',
    mongodbUri: requiredInProduction(
      'MONGODB_URI',
      process.env.MONGODB_URI,
    ),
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
