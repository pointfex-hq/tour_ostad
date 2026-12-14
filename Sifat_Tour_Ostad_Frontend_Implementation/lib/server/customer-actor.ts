import { ObjectId } from 'mongodb';
import { ApiError } from './api-envelope';

export type CustomerActor = {
  id: ObjectId;
  role: 'customer';
};

/** Interim identity contract until RH-08 supplies verified sessions/RBAC. */
export function requireCustomerActor(request: Request): CustomerActor {
  const role = request.headers.get('x-actor-role')?.toLowerCase();
  const id = request.headers.get('x-actor-id');
  if (role !== 'customer') throw new ApiError('FORBIDDEN', 'Customer access is required.');
  if (!id || !ObjectId.isValid(id)) {
    throw new ApiError('UNAUTHORIZED', 'An authenticated customer is required.');
  }
  return { id: new ObjectId(id), role: 'customer' };
}
