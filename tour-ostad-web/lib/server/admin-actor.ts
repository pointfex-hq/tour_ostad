import { ObjectId, type Db } from 'mongodb';
import { getDatabase } from '../db/get-database';
import { COLLECTIONS } from '../db/collection-names';
import { ApiError } from './api-envelope';
import { verifyAccessToken } from './access-token';
import { passwordMatches } from './accounts';

export type AdminActor = { id: string; role: 'admin' };

export async function sessionActor(request: Request, database: () => Promise<Db> = getDatabase) {
  const token = verifyAccessToken(request);
  const db = await database();
  const userId = new ObjectId(token.sub);
  const [session, user, assignments] = await Promise.all([
    db.collection(COLLECTIONS.authTokens).findOne({
      _id: new ObjectId(token.sid), userId, type: 'Refresh', consumedAt: null, revokedAt: null,
      expiresAt: { $gt: new Date() },
    }, { projection: { _id: 1 } }),
    db.collection(COLLECTIONS.users).findOne({ _id: userId, status: 'Active' }, { projection: { _id: 1 } }),
    db.collection(COLLECTIONS.userRoles).distinct('roleId', { userId }),
  ]);
  if (!session || !user) throw new ApiError('UNAUTHORIZED', 'Session is no longer active.');
  const roles = await db.collection(COLLECTIONS.roles).distinct('name', { _id: { $in: assignments } });
  return { id: token.sub, roles };
}

export async function requireAdminActor(request: Request, database = getDatabase): Promise<AdminActor> {
  const actor = await sessionActor(request, database);
  if (!actor.roles.includes('Admin')) throw new ApiError('FORBIDDEN', 'Administrator access is required.');
  return { id: actor.id, role: 'admin' };
}

export async function requireCurrentAdminPassword(db: Db, actorId: string, value: string): Promise<string> {
  const user = await db.collection(COLLECTIONS.users).findOne(
    { _id: new ObjectId(actorId), status: 'Active' },
    { projection: { passwordHash: 1 } },
  );
  if (typeof user?.passwordHash !== 'string' || !await passwordMatches(value, user.passwordHash)) {
    throw new ApiError('FORBIDDEN', 'Incorrect current password.');
  }
  return user.passwordHash;
}
