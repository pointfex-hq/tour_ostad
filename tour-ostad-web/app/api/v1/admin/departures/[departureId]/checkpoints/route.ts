import {
  adminCheckpoints,
  createAdminCheckpoint,
  updateAdminCheckpoint,
} from '@/lib/server/departure-operations';

export const GET = adminCheckpoints;
export const POST = createAdminCheckpoint;
export const PATCH = updateAdminCheckpoint;
