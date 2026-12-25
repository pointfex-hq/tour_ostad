import { staffCheckpoints, createCheckpoint, updateCheckpoint } from '@/lib/server/departure-operations';

export const GET = staffCheckpoints;
export const POST = createCheckpoint;
export const PATCH = updateCheckpoint;
