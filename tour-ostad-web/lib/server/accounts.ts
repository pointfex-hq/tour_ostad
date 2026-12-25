import { createHash, randomBytes, scrypt, timingSafeEqual } from 'node:crypto';
import { promisify } from 'node:util';
import { MongoServerError, ObjectId, type ClientSession, type Db } from 'mongodb';
import { z } from 'zod';
import { COLLECTIONS as C } from '../db/collection-names';
import { getDatabase } from '../db/get-database';
import { accessSeconds, issueAccessToken } from './access-token';
import { ApiError, ok, withApi } from './api-envelope';
import { recordAudit } from './audit';
import { getEnv } from './env';
import { enforceRateLimit } from './rate-limit';
import { parseJsonBody } from './validate';
import { scheduleQueuedEmailDelivery } from '../notifications/email-delivery-scheduler';
import { createPasswordResetOtp, hashPasswordResetOtp } from './password-reset-otp';

const derive = promisify(scrypt);
const email = z.string().trim().email().max(254).toLowerCase();
const password = z.string().min(8).max(128);
const tokenSchema = z.string().regex(/^[a-zA-Z0-9_-]{43}$/);
const digest = (s: string) => createHash('sha256').update(s).digest('hex');
const registration = z.object({
  name: z.string().trim().min(1).max(120), mobile: z.string().trim().regex(/^(?:\+?88)?01[3-9]\d{8}$/),
  email, password, preferredLanguage: z.enum(['en', 'bn']).default('en'),
});

export async function hashPassword(value: string) {
  const salt = randomBytes(16).toString('hex');
  return `${salt}:${(await derive(value, salt, 64) as Buffer).toString('hex')}`;
}

export async function passwordMatches(value: string, stored?: string) {
  const [salt, hash] = (stored ?? '').split(':');
  const result = Uint8Array.from(await derive(value, salt || 'unavailable', 64) as Buffer);
  return Boolean(hash?.length === 128 && timingSafeEqual(result, Uint8Array.from(Buffer.from(hash, 'hex'))));
}

type Context = { db: Db; session: ClientSession };
async function createToken(
  { db, session }: Context,
  userId: ObjectId,
  type: string,
  seconds: number,
  fields: Record<string, string> = {},
) {
  const raw = randomBytes(32).toString('base64url');
  const now = new Date();
  const result = await db.collection(C.authTokens).insertOne({ userId, type, tokenHash: digest(raw),
    ...fields, createdAt: now, expiresAt: new Date(+now + seconds * 1000), consumedAt: null, revokedAt: null }, { session });
  return { raw, id: result.insertedId };
}

export async function emailLink(
  context: Context,
  userId: ObjectId,
  address: string,
  type: 'EmailVerification' | 'PasswordReset' | 'StaffInvite',
) {
  const { raw, id } = await createToken(
    context,
    userId,
    type,
    type === 'EmailVerification' ? 86400 : 1800,
  );
  const path = { EmailVerification: '/auth/verify', PasswordReset: '/auth/reset-password', StaffInvite: '/auth/staff-setup' }[type];
  const url = new URL(path, getEnv().appBaseUrl);
  url.searchParams.set('token', raw);
  const now = new Date();
  await context.db.collection(C.notifications).insertOne({
    recipientUserId: userId, recipientAddress: address, eventId: id.toHexString(), subjectType: 'account',
    subjectId: userId.toHexString(), templateKey: type, channel: 'Email', status: 'Queued',
    subject: { EmailVerification: 'Verify your email address', PasswordReset: 'Reset your password', StaffInvite: 'Set up your staff account' }[type],
    body: url.toString(), attemptCount: 0, createdAt: now, updatedAt: now, nextAttemptAt: now,
  }, { session: context.session });
  scheduleQueuedEmailDelivery(context.db);
}

async function consume({ db, session }: Context, type: string, raw: string) {
  const token = await db.collection(C.authTokens).findOneAndUpdate({
    tokenHash: digest(raw), type, expiresAt: { $gt: new Date() }, consumedAt: null, revokedAt: null,
  }, { $set: { consumedAt: new Date() } }, { session });
  if (!token) throw new ApiError('UNAUTHORIZED', 'The link or session is invalid or expired.');
  return token.userId as ObjectId;
}

export async function transaction<T>(handler: (ctx: Context) => Promise<T>) {
  const db = await getDatabase();
  return db.client.withSession(session => session.withTransaction(() => handler({ db, session })));
}

const authRoute = (scope: string, handler: (request: Request, correlation: string) => Promise<Response>) =>
  withApi(async (request, correlation) => {
    enforceRateLimit(request, `auth:${scope}`, 20);
    return handler(request, correlation);
  });

export const register = authRoute('register', async (request, correlation) => {
  const input = await parseJsonBody(request, registration);
  const mobile = '+88' + input.mobile.slice(-11);
  const passwordHash = await hashPassword(input.password);
  try {
    await transaction(async ctx => {
      const now = new Date();
      const { insertedId } = await ctx.db.collection(C.users).insertOne({
        name: input.name, mobile, mobileNormalized: mobile, email: input.email, emailNormalized: input.email,
        passwordHash, preferredLanguage: input.preferredLanguage, status: 'Unverified', createdAt: now, updatedAt: now,
      }, { session: ctx.session });
      const role = await ctx.db.collection(C.roles).findOneAndUpdate({ name: 'Customer' },
        { $setOnInsert: { name: 'Customer', createdAt: now, updatedAt: now } },
        { upsert: true, returnDocument: 'after', session: ctx.session });
      await ctx.db.collection(C.userRoles).insertOne({ userId: insertedId, assignedBy: insertedId, roleId: role!._id,
        createdAt: now }, { session: ctx.session });
      await emailLink(ctx, insertedId, input.email, 'EmailVerification');
      await recordAudit({ actorId: insertedId.toHexString(), actorType: 'user', action: 'account.registered',
        targetType: 'user', targetId: insertedId.toHexString(), outcome: 'success', correlationId: correlation }, ctx);
    });
  } catch (error) {
    if (error instanceof MongoServerError && error.code === 11000) {
      const duplicateFields = Object.keys(error.keyPattern ?? {});
      const fields: Record<string, string> = {};
      if (duplicateFields.includes('emailNormalized')) {
        fields.email = 'An account already uses this email. Sign in or reset its password.';
      }
      if (duplicateFields.includes('mobileNormalized')) {
        fields.mobile = 'This mobile number is already registered. Use the existing account or enter a different number.';
      }
      if (Object.keys(fields).length) {
        throw new ApiError('CONFLICT', 'These account details are already in use.', fields);
      }
      console.error(
        `[api:${correlation}] registration hit an unexpected unique index: ${duplicateFields.join(', ') || 'unknown'}`,
      );
      throw new ApiError('SERVICE_ERROR', 'Could not create your account. Please try again shortly.');
    }
    throw error;
  }
  return ok({ status: 'Unverified' }, { requestId: correlation });
});

export const verifyEmail = authRoute('verify', async (request, correlation) => {
  const { token } = await parseJsonBody(request, z.object({ token: tokenSchema }));
  const result = await transaction(async ctx => {
    const now = new Date();
    const verification = await ctx.db.collection(C.authTokens).findOneAndUpdate({
      tokenHash: digest(token),
      type: 'EmailVerification',
      expiresAt: { $gt: now },
      consumedAt: null,
      revokedAt: null,
    }, { $set: { consumedAt: now } }, { session: ctx.session });
    if (!verification) throw new ApiError('UNAUTHORIZED', 'The link or session is invalid or expired.');

    const userId = verification.userId as ObjectId;
    const verified = await ctx.db.collection(C.users).updateOne({ _id: userId, status: 'Unverified' },
      { $set: { status: 'Active', emailVerifiedAt: now, updatedAt: now } }, { session: ctx.session });
    if (!verified.modifiedCount) throw new ApiError('CONFLICT', 'Account cannot be verified.');
    return { emailChanged: false as const };
  });
  return ok({ verified: true, ...result }, { requestId: correlation });
});

export const resendVerification = authRoute('resend-verification', async (request, correlation) => {
  const input = await parseJsonBody(request, z.object({ email }));
  enforceRateLimit(request, 'verify-resend-address', 3, 15 * 60000, input.email);
  await transaction(async ctx => {
    const user = await ctx.db.collection(C.users).findOne({ emailNormalized: input.email, status: 'Unverified', passwordHash: { $type: 'string' } }, { session: ctx.session });
    if (!user) return;
    await ctx.db.collection(C.authTokens).updateMany({ userId: user._id, type: 'EmailVerification', revokedAt: null },
      { $set: { revokedAt: new Date() } }, { session: ctx.session });
    await emailLink(ctx, user._id, input.email, 'EmailVerification');
  });
  return ok({ accepted: true }, { requestId: correlation });
});

export const setupStaff = authRoute('staff-setup', async (request, correlation) => {
  const input = await parseJsonBody(request, z.object({ token: tokenSchema, password }));
  const passwordHash = await hashPassword(input.password);
  await transaction(async ctx => {
    const userId = await consume(ctx, 'StaffInvite', input.token);
    const now = new Date();
    const staff = await ctx.db.collection(C.staff).findOneAndUpdate({ userId, status: 'InvitationPending' },
      { $set: { status: 'Active', joinedAt: now, updatedAt: now } }, { session: ctx.session });
    if (!staff) throw new ApiError('CONFLICT', 'Invitation is no longer pending.');
    const user = await ctx.db.collection(C.users).updateOne({ _id: userId, status: 'Unverified' },
      { $set: { status: 'Active', passwordHash, emailVerifiedAt: now, updatedAt: now } }, { session: ctx.session });
    if (!user.modifiedCount) throw new ApiError('CONFLICT', 'Account is no longer pending.');
    const role = await ctx.db.collection(C.roles).findOneAndUpdate({ name: staff.role },
      { $setOnInsert: { createdAt: now, updatedAt: now } }, { session: ctx.session, upsert: true, returnDocument: 'after' });
    await ctx.db.collection(C.userRoles).insertOne({ userId, roleId: role!._id, assignedBy: staff.invitedBy, createdAt: now }, { session: ctx.session });
    await recordAudit({ actorId: userId.toHexString(), actorType: 'staff', action: 'staff.activated',
      targetType: 'staff', targetId: staff._id.toHexString(), outcome: 'success', correlationId: correlation }, ctx);
  });
  return ok({ activated: true }, { requestId: correlation });
});

const refreshSeconds = 30 * 86400;
function cookies(response: Response, access: string, refresh: string) {
  const flags = `HttpOnly; SameSite=Lax${getEnv().nodeEnv === 'production' ? '; Secure' : ''}`;
  response.headers.set('cache-control', 'no-store');
  response.headers.append('set-cookie', `tour_ostad_session=${access}; Path=/; Max-Age=${access ? accessSeconds : 0}; ${flags}`);
  response.headers.append('set-cookie', `to_refresh=${refresh}; Path=/api/v1/auth; Max-Age=${refresh ? refreshSeconds : 0}; ${flags}`);
  return response;
}

async function startSession(ctx: Context, userId: ObjectId, correlation: string) {
  const refresh = await createToken(ctx, userId, 'Refresh', refreshSeconds);
  return cookies(ok({ authenticated: true }, { requestId: correlation }),
    issueAccessToken(userId.toHexString(), refresh.id.toHexString()), refresh.raw);
}

export const login = authRoute('login', async (request, correlation) => {
  const input = await parseJsonBody(request, z.object({ email, password: z.string().max(128) }));
  enforceRateLimit(request, 'login-account', 8, 15 * 60000, input.email);
  const db = await getDatabase();
  const user = await db.collection(C.users).findOne({ emailNormalized: input.email });
  if (!await passwordMatches(input.password, user?.passwordHash) || user?.status !== 'Active') {
    throw new ApiError('UNAUTHORIZED', 'Email or password is incorrect, or the account is inactive.');
  }
  return transaction(async ctx => {
    const result = await db.collection(C.users).updateOne({ _id: user._id, status: 'Active', passwordHash: user.passwordHash },
      { $set: { lastLoginAt: new Date() } }, { session: ctx.session });
    if (!result.matchedCount) throw new ApiError('UNAUTHORIZED', 'Account has changed.');
    return startSession(ctx, user._id, correlation);
  });
});

function refreshCookie(request: Request) {
  return request.headers.get('cookie')?.match(/(?:^|;\s*)to_refresh=([a-zA-Z0-9_-]{43})(?:;|$)/)?.[1] ?? '';
}

export const refresh = authRoute('refresh', (request, correlation) => transaction(async ctx => {
  const id = await consume(ctx, 'Refresh', refreshCookie(request));
  const user = await ctx.db.collection(C.users).findOne({ _id: id, status: 'Active' }, { session: ctx.session });
  if (!user) throw new ApiError('UNAUTHORIZED', 'Account is inactive.');
  return startSession(ctx, id, correlation);
}));

export const logout = authRoute('logout', async (request, correlation) => {
  const db = await getDatabase();
  await db.collection(C.authTokens).updateOne({ type: 'Refresh', tokenHash: digest(refreshCookie(request)) },
    { $set: { revokedAt: new Date() } });
  return cookies(ok({ authenticated: false }, { requestId: correlation }), '', '');
});

export const forgotPassword = authRoute('forgot-password', async (request, correlation) => {
  const input = await parseJsonBody(request, z.object({ email }));
  enforceRateLimit(request, 'password-reset-request-email', 3, 15 * 60_000, input.email);
  const secret = getEnv().accessTokenSecret;
  if (!secret || Buffer.byteLength(secret) < 32) {
    throw new ApiError('SERVICE_ERROR', 'Password reset is not configured on the server.');
  }
  await transaction(async ctx => {
    const user = await ctx.db.collection(C.users).findOne(
      {
        emailNormalized: input.email,
        status: { $in: ['Active', 'Unverified'] },
        passwordHash: { $type: 'string' },
      },
      { session: ctx.session },
    );
    if (!user) return;

    const now = new Date();
    const activeOtps = await ctx.db.collection(C.authTokens).find(
      { userId: user._id, type: 'PasswordResetOtp', consumedAt: null, revokedAt: null },
      { projection: { _id: 1 }, session: ctx.session },
    ).toArray();
    const priorIds = activeOtps.map((item) => item._id);
    if (priorIds.length > 0) {
      await ctx.db.collection(C.authTokens).updateMany(
        { _id: { $in: priorIds }, consumedAt: null, revokedAt: null },
        { $set: { revokedAt: now } },
        { session: ctx.session },
      );
      await ctx.db.collection(C.notifications).updateMany(
        { eventId: { $in: priorIds.map((id) => id.toHexString()) }, channel: 'Email', status: 'Queued' },
        { $set: { status: 'Failed', failureReason: 'Password reset code was replaced.', updatedAt: now } },
        { session: ctx.session },
      );
    }

    const { code, tokenHash } = createPasswordResetOtp(secret, user._id.toHexString());
    const { insertedId } = await ctx.db.collection(C.authTokens).insertOne({
      userId: user._id,
      type: 'PasswordResetOtp',
      tokenHash,
      createdAt: now,
      expiresAt: new Date(now.getTime() + 10 * 60_000),
      consumedAt: null,
      revokedAt: null,
    }, { session: ctx.session });
    await ctx.db.collection(C.notifications).insertOne({
      recipientUserId: user._id,
      recipientAddress: input.email,
      eventId: insertedId.toHexString(),
      subjectType: 'account',
      subjectId: user._id.toHexString(),
      templateKey: 'PasswordReset',
      channel: 'Email',
      status: 'Queued',
      subject: 'Your Tour Ostad password reset code',
      body: `Your password reset code is ${code}. It expires in 10 minutes. If you did not request this, you can ignore this email.`,
      attemptCount: 0,
      createdAt: now,
      updatedAt: now,
      nextAttemptAt: now,
    }, { session: ctx.session });
    scheduleQueuedEmailDelivery(ctx.db);
  });
  return ok({ accepted: true }, { requestId: correlation });
});

export const verifyPasswordResetOtp = authRoute('verify-password-reset-otp', async (request, correlation) => {
  const input = await parseJsonBody(request, z.object({
    email,
    code: z.string().regex(/^\d{6}$/),
  }));
  enforceRateLimit(request, 'password-reset-otp-email', 8, 15 * 60_000, input.email);

  const resetToken = await transaction(async ctx => {
    const user = await ctx.db.collection(C.users).findOne(
      {
        emailNormalized: input.email,
        status: { $in: ['Active', 'Unverified'] },
        passwordHash: { $type: 'string' },
      },
      { projection: { _id: 1 }, session: ctx.session },
    );
    const secret = getEnv().accessTokenSecret;
    if (!user || !secret || Buffer.byteLength(secret) < 32) {
      throw new ApiError('UNAUTHORIZED', 'The code is invalid or expired. Request a new code and try again.');
    }

    const now = new Date();
    const otp = await ctx.db.collection(C.authTokens).findOneAndUpdate(
      {
        userId: user._id,
        type: 'PasswordResetOtp',
        tokenHash: hashPasswordResetOtp(secret, user._id.toHexString(), input.code),
        expiresAt: { $gt: now },
        consumedAt: null,
        revokedAt: null,
      },
      { $set: { consumedAt: now } },
      { session: ctx.session, returnDocument: 'after' },
    );
    if (!otp) {
      throw new ApiError('UNAUTHORIZED', 'The code is invalid or expired. Request a new code and try again.');
    }
    return (await createToken(ctx, user._id, 'PasswordReset', 10 * 60)).raw;
  });

  return ok({ verified: true, token: resetToken }, { requestId: correlation });
});

export const resetPassword = authRoute('reset-password', async (request, correlation) => {
  const input = await parseJsonBody(request, z.object({ token: tokenSchema, password }));
  const passwordHash = await hashPassword(input.password);
  await transaction(async ctx => {
    const userId = await consume(ctx, 'PasswordReset', input.token);
    const users = ctx.db.collection(C.users);
    const user = await users.findOne(
      { _id: userId, status: { $in: ['Active', 'Unverified'] } },
      { projection: { status: 1 }, session: ctx.session },
    );
    if (!user) throw new ApiError('UNAUTHORIZED', 'Account is inactive.');
    const now = new Date();
    const updated = await users.updateOne(
      { _id: userId, status: user.status },
      {
        $set: {
          passwordHash,
          updatedAt: now,
          ...(user.status === 'Unverified'
            ? { status: 'Active', emailVerifiedAt: now }
            : {}),
        },
      },
      { session: ctx.session },
    );
    if (!updated.matchedCount) throw new ApiError('CONFLICT', 'Account has changed.');
    await ctx.db.collection(C.authTokens).updateMany({ userId, type: { $in: ['Refresh', 'PasswordReset', 'PasswordResetOtp', 'EmailVerification', 'EmailChange', 'EmailChangeOtp'] }, revokedAt: null },
      { $set: { revokedAt: new Date() } }, { session: ctx.session });
    await recordAudit({ actorType: 'user', actorId: userId.toHexString(), action: 'account.password.reset',
      targetType: 'user', targetId: userId.toHexString(), outcome: 'success', correlationId: correlation }, ctx);
  });
  return cookies(ok({ reset: true }, { requestId: correlation }), '', '');
});
