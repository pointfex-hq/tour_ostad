// RH-01: Liveness/health route for the single Next.js full-stack codebase
// (SRS 2.5). Load balancers, staging checks (OT-04) and smoke tests use it
// to prove the API layer runs; it never exposes secrets or record data.
import { getEnv } from '@/lib/server/env';

export const runtime = 'nodejs';
export const dynamic = 'force-dynamic';

export async function GET() {
  const env = getEnv();
  return Response.json(
    {
      status: 'ok',
      service: env.appName,
      version: env.appVersion,
      env: env.nodeEnv,
      time: new Date().toISOString(),
    },
    { status: 200 },
  );
}
