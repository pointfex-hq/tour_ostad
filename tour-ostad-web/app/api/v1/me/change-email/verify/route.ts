import { MongoServerError, ObjectId } from 'mongodb';
import { z } from 'zod';
import { COLLECTIONS } from '@/lib/db/collection-names';
import { getDatabase } from '@/lib/db/get-database';
import { getEnv } from '@/lib/server/env';
import { transaction } from '@/lib/server/accounts';
import { ApiError, ok, withApi } from '@/lib/server/api-envelope';
import { sessionActor, requireCurrentAdminPassword } from '@/lib/server/admin-actor';
import { enforceRateLimit } from '@/lib/server/rate-limit';
import { recordAudit } from '@/lib/server/audit';
import { parseJsonBody } from '@/lib/server/validate';
import { hashEmailChangeOtp } from '@/lib/server/password-reset-otp';

const verifySchema = z.object({
  email: z.string().trim().email().max(254).toLowerCase(),
  code: z.string().regex(/^\d{6}$/),
  currentPassword: z.string().max(128),
}).strict();

export const POST = withApi(async (request, correlation) => {
  const actor = await sessionActor(request);
  if (!actor.roles.includes('Admin')) {
    throw new ApiError('FORBIDDEN', 'Administrator access is required.');
  }
  enforceRateLimit(request, 'admin-email-change-verify', 8, 15 * 60_000, actor.id);

  const input = await parseJsonBody(request, verifySchema);
  const secret = getEnv().accessTokenSecret;
  if (!secret || Buffer.byteLength(secret) < 32) {
    throw new ApiError('SERVICE_ERROR', 'Email verification is not configured on the server.');
  }
  const db = await getDatabase();
  const passwordHash = await requireCurrentAdminPassword(db, actor.id, input.currentPassword);
  const userId = new ObjectId(actor.id);

  try {
    await transaction(async ({ db: transactionDb, session }) => {
      const now = new Date();
      const token = await transactionDb.collection(COLLECTIONS.authTokens).findOneAndUpdate(
        {
          userId,
          type: 'EmailChangeOtp',
          targetEmail: input.email,
          tokenHash: hashEmailChangeOtp(secret, actor.id, input.email, input.code),
          expiresAt: { $gt: now },
          consumedAt: null,
          revokedAt: null,
        },
        { $set: { consumedAt: now } },
        { session, returnDocument: 'after' },
      );
      if (!token) {
        throw new ApiError('UNAUTHORIZED', 'The code is invalid or expired. Request a new code and try again.');
      }

      const user = await transactionDb.collection(COLLECTIONS.users).findOne(
        { _id: userId, status: 'Active', passwordHash },
        { projection: { emailNormalized: 1 }, session },
      );
      if (!user) throw new ApiError('CONFLICT', 'Account has changed. Sign in again and retry.');
      if (user.emailNormalized === input.email) {
        throw new ApiError('CONFLICT', 'This email address is already your login email.');
      }

      const existing = await transactionDb.collection(COLLECTIONS.users).findOne(
        { emailNormalized: input.email, _id: { $ne: userId } },
        { projection: { _id: 1 }, session },
      );
      if (existing) throw new ApiError('CONFLICT', 'This email address is already in use.');

      const changed = await transactionDb.collection(COLLECTIONS.users).updateOne(
        { _id: userId, status: 'Active', passwordHash },
        { $set: {
          email: input.email,
          emailNormalized: input.email,
          emailVerifiedAt: now,
          updatedAt: now,
        } },
        { session },
      );
      if (!changed.modifiedCount) throw new ApiError('CONFLICT', 'Account cannot be updated.');

      await transactionDb.collection(COLLECTIONS.authTokens).updateMany(
        { userId, type: { $in: ['EmailChange', 'EmailChangeOtp'] }, consumedAt: null, revokedAt: null },
        { $set: { revokedAt: now } },
        { session },
      );
      await transactionDb.collection(COLLECTIONS.authTokens).updateMany(
        { userId, type: 'Refresh', consumedAt: null, revokedAt: null },
        { $set: { revokedAt: now } },
        { session },
      );
      await recordAudit({
        actorId: actor.id,
        actorType: 'user',
        action: 'account.email.changed',
        targetType: 'user',
        targetId: actor.id,
        outcome: 'success',
        correlationId: correlation,
      }, { db: transactionDb, session });
    });
  } catch (error) {
    if (error instanceof MongoServerError && error.code === 11000) {
      throw new ApiError('CONFLICT', 'This email address is already in use.');
    }
    throw error;
  }

  return ok({ verified: true, email: input.email }, { requestId: correlation });
});
