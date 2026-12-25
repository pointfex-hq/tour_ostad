import { MongoServerError, ObjectId } from 'mongodb';
import { z } from 'zod';
import { COLLECTIONS as C } from '@/lib/db/collection-names';
import { getDatabase } from '@/lib/db/get-database';
import { emailLink, transaction } from '@/lib/server/accounts';
import { requireAdminActor } from '@/lib/server/admin-actor';
import { ApiError, ok, withApi } from '@/lib/server/api-envelope';
import { recordAudit } from '@/lib/server/audit';
import { parseJsonBody } from '@/lib/server/validate';

export const GET = withApi(async (request, requestId) => {
  await requireAdminActor(request);
  const db = await getDatabase();
  const rows = await db.collection(C.staff).find({ deletedAt: { $exists: false } }).toArray();
  const userIds = rows.map((row) => row.userId as ObjectId);
  const users = await db.collection(C.users).find(
    { _id: { $in: userIds } },
    { projection: { name: 1, email: 1, mobile: 1, status: 1, lastLoginAt: 1 } },
  ).toArray();
  const userById = new Map(users.map((user) => [user._id.toHexString(), user]));
  return ok(rows.map((row) => {
    const user = userById.get((row.userId as ObjectId).toHexString());
    return {
      _id: row._id.toHexString(),
      userId: (row.userId as ObjectId).toHexString(),
      employeeCode: row.employeeCode,
      role: row.role,
      status: row.status,
      name: user?.name ?? 'Unknown staff',
      email: user?.email ?? '',
      mobile: user?.mobile ?? '',
      accountStatus: user?.status ?? 'Disabled',
      joinedAt: row.joinedAt ? (row.joinedAt as Date).toISOString() : null,
      lastLoginAt: user?.lastLoginAt ? (user.lastLoginAt as Date).toISOString() : null,
    };
  }), { requestId });
});

export const POST = withApi(async (request, correlation) => {
  const actor = await requireAdminActor(request);
  const input = await parseJsonBody(request, z.object({ name: z.string().trim().min(1).max(120), email: z.string().trim().email().toLowerCase(),
    mobile: z.string().regex(/^(?:\+?88)?01[3-9]\d{8}$/), employeeCode: z.string().trim().min(1).max(50),
    role: z.enum(['TourManager', 'Guide', 'Staff']), restoreExistingAccess: z.boolean().optional() }).strict());
  let staffId = new ObjectId();
  let existingAccount = false;
  let restoredAccount = false;
  let restoredProfile = false;
  let status: 'InvitationPending' | 'Active' = 'InvitationPending';
  try {
    await transaction(async ctx => {
      const now = new Date();
      const mobile = '+88' + input.mobile.slice(-11);
      const users = ctx.db.collection(C.users);
      const staffCollection = ctx.db.collection(C.staff);
      const matchingUsers = await users.find({
        $or: [{ emailNormalized: input.email }, { mobileNormalized: mobile }],
      }, { projection: { name: 1, emailNormalized: 1, mobileNormalized: 1, passwordHash: 1, status: 1 }, session: ctx.session }).toArray();
      if (matchingUsers.length > 1) {
        throw new ApiError(
          'CONFLICT',
          'The email and mobile are registered to different accounts. Enter the exact email and mobile from one account, or use details not registered to any account.',
        );
      }

      let userId: ObjectId;
      if (matchingUsers.length === 1) {
        const user = matchingUsers[0]!;
        existingAccount = true;
        if (user.emailNormalized !== input.email || user.mobileNormalized !== mobile) {
          throw new ApiError(
            'CONFLICT',
            'An account already uses this email or mobile, even if it is not listed as staff. To add that person, enter the exact email and mobile registered on the same account. To invite someone new, use an email and mobile not already registered.',
          );
        }
        if (user.status === 'Blocked') {
          throw new ApiError('CONFLICT', 'This account is blocked. Unblock it before adding staff access.');
        }
        const existingStaff = await staffCollection.findOne({ userId: user._id }, { session: ctx.session });
        if (existingStaff && !existingStaff.deletedAt) {
          throw new ApiError('CONFLICT', 'This account already has a staff profile. Manage it from the Staff & guides directory.');
        }
        if ((user.status === 'Disabled' || existingStaff?.deletedAt) && !input.restoreExistingAccess) {
          throw new ApiError('CONFLICT', 'This account or staff profile was disabled or removed. Select “Restore previous staff access” to reactivate it.');
        }
        if (user.status !== 'Active' && user.status !== 'Unverified' && user.status !== 'Disabled') {
          throw new ApiError('CONFLICT', 'This account cannot be linked to staff access in its current state.');
        }

        const roleIds = await ctx.db.collection(C.userRoles).distinct('roleId', { userId: user._id }, { session: ctx.session });
        const assignedRoles = await ctx.db.collection(C.roles).find(
          { _id: { $in: roleIds } },
          { projection: { name: 1 }, session: ctx.session },
        ).toArray();
        if (assignedRoles.some(assignedRole => assignedRole.name === 'Admin')) {
          throw new ApiError('CONFLICT', 'An administrator account cannot be linked as a staff account.');
        }

        userId = user._id as ObjectId;
        if (existingStaff?.deletedAt) {
          staffId = existingStaff._id as ObjectId;
          restoredProfile = true;
        }
        if (user.status === 'Disabled') {
          restoredAccount = true;
          status = typeof user.passwordHash === 'string' ? 'Active' : 'InvitationPending';
          const restored = await users.updateOne(
            { _id: userId, status: 'Disabled' },
            { $set: { status: status === 'Active' ? 'Active' : 'Unverified', updatedAt: now } },
            { session: ctx.session },
          );
          if (!restored.modifiedCount) throw new ApiError('CONFLICT', 'The account status changed. Reload the staff directory and try again.');
          await ctx.db.collection(C.authTokens).updateMany(
            { userId, type: { $in: ['Refresh', 'StaffInvite'] }, revokedAt: null },
            { $set: { revokedAt: now } },
            { session: ctx.session },
          );
        }
        if (user.status === 'Active') status = 'Active';
        if (restoredAccount || restoredProfile) {
          const staffRoleIds = await ctx.db.collection(C.roles).distinct(
            '_id',
            { name: { $in: ['TourManager', 'Guide', 'Staff'] } },
            { session: ctx.session },
          );
          if (staffRoleIds.length) {
            await ctx.db.collection(C.userRoles).deleteMany(
              { userId, roleId: { $in: staffRoleIds } },
              { session: ctx.session },
            );
          }
        }
        if (status === 'Active') {
          const staffRole = await ctx.db.collection(C.roles).findOneAndUpdate(
            { name: input.role },
            { $setOnInsert: { name: input.role, createdAt: now, updatedAt: now } },
            { upsert: true, returnDocument: 'after', session: ctx.session },
          );
          await ctx.db.collection(C.userRoles).updateOne(
            { userId, roleId: staffRole!._id },
            { $setOnInsert: { userId, assignedBy: new ObjectId(actor.id), createdAt: now } },
            { upsert: true, session: ctx.session },
          );
        }
      } else {
        const { insertedId } = await users.insertOne({ name: input.name, mobile, mobileNormalized: mobile,
          email: input.email, emailNormalized: input.email, preferredLanguage: 'en', status: 'Unverified',
          createdAt: now, updatedAt: now }, { session: ctx.session });
        userId = insertedId;
      }

      if (restoredProfile) {
        const unset: Record<string, string> = { deletedAt: '', deletedBy: '', disabledAt: '' };
        if (status === 'InvitationPending') unset.joinedAt = '';
        const restored = await staffCollection.updateOne(
          { _id: staffId, userId, deletedAt: { $exists: true } },
          {
            $set: {
              role: input.role,
              employeeCode: input.employeeCode,
              status,
              updatedAt: now,
              ...(status === 'Active' ? { joinedAt: now } : {}),
            },
            $unset: unset,
          },
          { session: ctx.session },
        );
        if (!restored.matchedCount) throw new ApiError('CONFLICT', 'The staff profile changed. Reload the staff directory and try again.');
      } else {
        await staffCollection.insertOne({ _id: staffId, userId, role: input.role, employeeCode: input.employeeCode,
          invitedBy: new ObjectId(actor.id), status, ...(status === 'Active' ? { joinedAt: now } : {}),
          createdAt: now, updatedAt: now }, { session: ctx.session });
      }
      if (status === 'InvitationPending') await emailLink(ctx, userId, input.email, 'StaffInvite');
      await recordAudit({ actorId: actor.id, actorType: 'staff',
        action: restoredAccount || restoredProfile ? 'staff.restored' : 'staff.invited', targetType: 'staff',
        targetId: staffId.toHexString(), outcome: 'success', correlationId: correlation,
        detail: { existingAccount, role: input.role, restoredAccount, restoredProfile } }, ctx);
    });
  } catch (error) {
    if (error instanceof MongoServerError && error.code === 11000) {
      if (error.keyPattern?.employeeCode) throw new ApiError('CONFLICT', 'That employee code is already assigned. Choose a unique employee code.');
      if (error.keyPattern?.emailNormalized || error.keyPattern?.mobileNormalized) {
        throw new ApiError('CONFLICT', 'That email or mobile number belongs to another account. Use the existing account details.');
      }
      if (error.keyPattern?.userId) throw new ApiError('CONFLICT', 'This account already has a staff profile.');
      throw new ApiError('CONFLICT', 'One of the staff details is already in use. Check the email, mobile number, and employee code.');
    }
    throw error;
  }
  return ok({ id: staffId, status, existingAccount, restoredAccount, restoredProfile }, { requestId: correlation });
});
