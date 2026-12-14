import { timingSafeEqual, createHash } from 'node:crypto';
import { ApiError } from './api-envelope';
import { enforceRateLimit } from './rate-limit';
export function workspaceAccess(request: Request, role: 'admin' | 'staff') {
  enforceRateLimit(request, 'workspace-' + role, 120);
  const key =
    role === 'admin'
      ? process.env.ADMIN_WORKSPACE_KEY
      : process.env.STAFF_WORKSPACE_KEY;
  const digest = (value: string) =>
    Uint8Array.from(createHash('sha256').update(value).digest());
  if (
    !key ||
    !timingSafeEqual(
      digest(request.headers.get('authorization') || ''),
      digest('Bearer ' + key),
    )
  )
    throw new ApiError('UNAUTHORIZED', 'Enter your workspace access key.');
}
