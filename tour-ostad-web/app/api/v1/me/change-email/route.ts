import { ObjectId } from 'mongodb';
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
import { scheduleQueuedEmailDelivery } from '@/lib/notifications/email-delivery-scheduler';
import { createEmailChangeOtp } from '@/lib/server/password-reset-otp';

const requestSchema = z.object({
  currentPassword: z.string().max(128),
  email: z.string().trim().email().max(254).toLowerCase(),
}).strict();

export const POST = withApi(async (request, correlation) => {
  const actor = await sessionActor(request);
  if (!actor.roles.includes('Admin')) {
    throw new ApiError('FORBIDDEN', 'Administrator access is required.');
  }
  enforceRateLimit(request, 'admin-email-change', 5, 15 * 60_000, actor.id);

  const input = await parseJsonBody(request, requestSchema);
  const db = await getDatabase();
  const passwordHash = await requireCurrentAdminPassword(db, actor.id, input.currentPassword);
  const secret = getEnv().accessTokenSecret;
  if (!secret || Buffer.byteLength(secret) < 32) {
    throw new ApiError('SERVICE_ERROR', 'Email verification is not configured on the server.');
  }
  const userId = new ObjectId(actor.id);

  await transaction(async ({ db: transactionDb, session }) => {
    const user = await transactionDb.collection(COLLECTIONS.users).findOne(
      { _id: userId, status: 'Active', passwordHash },
      { projection: { emailNormalized: 1 }, session },
    );
    if (!user) throw new ApiError('CONFLICT', 'Account has changed. Sign in again and retry.');
    if (user.emailNormalized === input.email) {
      throw new ApiError('VALIDATION_ERROR', 'Enter a different email address.');
    }

    const existing = await transactionDb.collection(COLLECTIONS.users).findOne(
      { emailNormalized: input.email, _id: { $ne: userId } },
      { projection: { _id: 1 }, session },
    );
    if (existing) throw new ApiError('CONFLICT', 'This email address is already in use.');

    const now = new Date();
    const activeTokens = await transactionDb.collection(COLLECTIONS.authTokens).find(
      { userId, type: { $in: ['EmailChange', 'EmailChangeOtp'] }, consumedAt: null, revokedAt: null },
      { projection: { _id: 1 }, session },
    ).toArray();
    const priorIds = activeTokens.map((token) => token._id);
    if (priorIds.length > 0) {
      await transactionDb.collection(COLLECTIONS.authTokens).updateMany(
        { _id: { $in: priorIds }, consumedAt: null, revokedAt: null },
        { $set: { revokedAt: now } },
        { session },
      );
      await transactionDb.collection(COLLECTIONS.notifications).updateMany(
        { eventId: { $in: priorIds.map((id) => id.toHexString()) }, channel: 'Email', status: 'Queued' },
        { $set: { status: 'Failed', failureReason: 'Email verification code was replaced.', updatedAt: now } },
        { session },
      );
    }

    const { code, tokenHash } = createEmailChangeOtp(secret, actor.id, input.email);
    const { insertedId } = await transactionDb.collection(COLLECTIONS.authTokens).insertOne({
      userId,
      type: 'EmailChangeOtp',
      targetEmail: input.email,
      tokenHash,
      createdAt: now,
      expiresAt: new Date(now.getTime() + 10 * 60_000),
      consumedAt: null,
      revokedAt: null,
    }, { session });
    await transactionDb.collection(COLLECTIONS.notifications).insertOne({
      recipientUserId: userId,
      recipientAddress: input.email,
      eventId: insertedId.toHexString(),
      subjectType: 'account',
      subjectId: userId.toHexString(),
      templateKey: 'EmailChangeOtp',
      channel: 'Email',
      status: 'Queued',
      subject: 'Your Tour Ostad login email verification code',
      body: `Your login email verification code is ${code}. It expires in 10 minutes. If you did not request this, you can ignore this email.`,
      attemptCount: 0,
      createdAt: now,
      updatedAt: now,
      nextAttemptAt: now,
    }, { session });
    await recordAudit({
      actorId: actor.id,
      actorType: 'user',
      action: 'account.email.change_requested',
      targetType: 'user',
      targetId: actor.id,
      outcome: 'success',
      correlationId: correlation,
    }, { db: transactionDb, session });
  });
  scheduleQueuedEmailDelivery(db);

  return ok({ verificationRequired: true, expiresInSeconds: 600 }, { requestId: correlation });
});
