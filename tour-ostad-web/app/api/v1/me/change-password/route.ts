import { ObjectId } from 'mongodb';
import { z } from 'zod';
import { sessionActor } from '@/lib/server/admin-actor';
import { ApiError, ok, withApi } from '@/lib/server/api-envelope';
import { getDatabase } from '@/lib/db/get-database';
import { COLLECTIONS as C } from '@/lib/db/collection-names';
import { parseJsonBody } from '@/lib/server/validate';
import { hashPassword, passwordMatches } from '@/lib/server/accounts';
import { recordAudit } from '@/lib/server/audit';

export const POST = withApi(async (request, correlation) => {
  const actor = await sessionActor(request);
  const input = await parseJsonBody(request, z.object({ currentPassword: z.string().max(128), newPassword: z.string().min(8).max(128) }));
  const db = await getDatabase();
  const _id = new ObjectId(actor.id);
  const user = await db.collection(C.users).findOne({ _id, status: 'Active' });
  if (!user || !await passwordMatches(input.currentPassword, user.passwordHash)) throw new ApiError('FORBIDDEN', 'Incorrect current password.');
  const passwordHash = await hashPassword(input.newPassword);
  await db.client.withSession(session => session.withTransaction(async () => {
    const changedAt = new Date();
    const result = await db.collection(C.users).updateOne({ _id, status: 'Active', passwordHash: user.passwordHash },
      { $set: { passwordHash, passwordChangedAt: changedAt, updatedAt: changedAt } }, { session });
    if (!result.modifiedCount) throw new ApiError('CONFLICT', 'Account has changed.');
    await db.collection(C.authTokens).updateMany({ userId: _id, type: { $in: ['Refresh', 'PasswordReset', 'EmailChange', 'EmailChangeOtp'] } },
      { $set: { revokedAt: new Date() } }, { session });
    await recordAudit({ actorId: actor.id, actorType: 'user', action: 'account.password.changed', targetType: 'user',
      targetId: actor.id, outcome: 'success', correlationId: correlation }, { db, session });
  }));
  return ok({ changed: true }, { requestId: correlation });
});
