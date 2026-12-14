import { ApiError } from './api-envelope';

export type AdminActor = {
  id: string;
  role: 'admin';
};

/** Interim API authorization contract until RH-08 supplies verified sessions/RBAC. */
export function requireAdminActor(request: Request): AdminActor {
  const role = request.headers.get('x-actor-role')?.toLowerCase();
  const id = request.headers.get('x-actor-id');
  if (role !== 'admin') {
    throw new ApiError('FORBIDDEN', 'Administrator access is required.');
  }
  if (!id) {
    throw new ApiError('UNAUTHORIZED', 'An authenticated administrator is required.');
  }
  return { id, role: 'admin' };
}
