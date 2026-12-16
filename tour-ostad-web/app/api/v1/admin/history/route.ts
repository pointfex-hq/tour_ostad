import { listAdminHistory } from '@/lib/history/admin-history-repository';
import {
  adminPackageOptions,
  runAdminPackageRoute,
} from '@/lib/packages/admin-package-route';

export const runtime = 'nodejs';
export const dynamic = 'force-dynamic';

export async function GET(request: Request) {
  const response = await runAdminPackageRoute(
    request,
    'admin-tour-history-list',
    async ({ db }) => ({ data: await listAdminHistory(db) }),
  );
  response.headers.set('Cache-Control', 'private, no-store');
  return response;
}

export function OPTIONS(request: Request) {
  return adminPackageOptions(request);
}
