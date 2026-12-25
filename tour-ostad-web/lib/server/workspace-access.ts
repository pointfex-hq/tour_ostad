import { createHash, timingSafeEqual } from 'node:crypto';
import { ApiError } from './api-envelope';
import { enforceRateLimit } from './rate-limit';
import { getDatabase } from '../db/get-database';
import {
  getLegacyWorkspaceKey,
  getWorkspaceKey,
  verifyWorkspaceKey,
  type WorkspaceKeyRole,
} from './workspace-keys';

function matchesLegacyKey(authorization: string, key: string): boolean {
  const digest = (value: string) => createHash('sha256').update(value).digest('hex');
  const encoder = new TextEncoder();
  return timingSafeEqual(
    encoder.encode(digest(authorization)),
    encoder.encode(digest(`Bearer ${key}`)),
  );
}

export async function workspaceAccess(request: Request, role: WorkspaceKeyRole) {
  enforceRateLimit(request, 'workspace-' + role, 120);
  const authorization = request.headers.get('authorization') || '';
  const presentedKey = authorization.startsWith('Bearer ')
    ? authorization.slice('Bearer '.length)
    : '';
  const db = await getDatabase();
  const stored = await getWorkspaceKey(db, role);
  const valid = stored
    ? await verifyWorkspaceKey(presentedKey, stored.keyHash)
    : (() => {
        const legacyKey = getLegacyWorkspaceKey(role);
        return Boolean(legacyKey && matchesLegacyKey(authorization, legacyKey));
      })();
  if (!valid)
    throw new ApiError('UNAUTHORIZED', 'Enter your workspace access key.');
}
