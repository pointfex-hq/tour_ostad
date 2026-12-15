import { ObjectId } from 'mongodb';
import { z } from 'zod';
import { COLLECTIONS as C } from '@/lib/db/collection-names';
import { emailLink, transaction } from '@/lib/server/accounts';
import { requireAdminActor } from '@/lib/server/admin-actor';
import { ApiError, correlationId, fail, ok } from '@/lib/server/api-envelope';
import { recordAudit } from '@/lib/server/audit';
import { parseJsonBody } from '@/lib/server/validate';

export async function PATCH(request: Request, { params }: { params: Promise<{ staffId: string }> }) {
  const correlation = correlationId(request);
  try {
    const actor = await requireAdminActor(request);
    const { staffId } = await params;
    if (!ObjectId.isValid(staffId)) throw new ApiError('NOT_FOUND', 'Staff member not found.');
    const input = await parseJsonBody(request, z.union([z.object({ reissue: z.literal(true) }).strict(),
      z.object({
        status: z.enum(['Active', 'Disabled', 'OnLeave']).optional(),
        name: z.string().trim().min(1).max(120).optional(),
        role: z.enum(['TourManager', 'Guide', 'Staff']).optional(),
      }).strict().refine(value => value.name || value.status || value.role)]));
    await transaction(async ctx => {
      const _id = new ObjectId(staffId);
      const opt = { session: ctx.session };
      const staff = await ctx.db.collection(C.staff).findOneAndUpdate(
        { _id, deletedAt: { $exists: false } },
        { $inc: { scheduleVersion: 1 } },
        opt,
      );
      if (!staff) throw new ApiError('NOT_FOUND', 'Staff member not found.');
      const user = await ctx.db.collection(C.users).findOne({ _id: staff.userId }, opt);
      if (!user) throw new ApiError('CONFLICT', 'Staff account is missing.');
      if ('reissue' in input) {
        if (staff.status !== 'InvitationPending') throw new ApiError('CONFLICT', 'Only pending invitations can be reissued.');
        await ctx.db.collection(C.authTokens).updateMany({ userId: user._id, type: 'StaffInvite', revokedAt: null }, { $set: { revokedAt: new Date() } }, opt);
        await emailLink(ctx, user._id, user.email, 'StaffInvite');
      } else {
        if (staff.status === 'InvitationPending') throw new ApiError('CONFLICT', 'Finish invitation setup first.');
        if (input.role) {
          await ctx.db.collection(C.staff).updateOne(
            { _id },
            { $set: { role: input.role, updatedAt: new Date() } },
            opt,
          );
          const role = await ctx.db.collection(C.roles).findOneAndUpdate(
            { name: input.role },
            { $setOnInsert: { name: input.role, createdAt: new Date(), updatedAt: new Date() } },
            { upsert: true, returnDocument: 'after', session: ctx.session },
          );
          const oldRoleNames = ['TourManager', 'Guide', 'Staff'].filter((name) => name !== input.role);
          const oldRoles = await ctx.db.collection(C.roles).find(
            { name: { $in: oldRoleNames } },
            { projection: { _id: 1 }, session: ctx.session },
          ).toArray();
          await ctx.db.collection(C.userRoles).deleteMany(
            { userId: user._id, roleId: { $in: oldRoles.map((item) => item._id) } },
            opt,
          );
          await ctx.db.collection(C.userRoles).updateOne(
            { userId: user._id, roleId: role!._id },
            { $setOnInsert: { userId: user._id, roleId: role!._id, assignedBy: new ObjectId(actor.id), createdAt: new Date() } },
            { upsert: true, session: ctx.session },
          );
        }
        if (input.status && input.status !== 'Active') {
          const active = await ctx.db.collection(C.staffAssignments).findOne({ staffId: _id, endsAt: { $gte: new Date() },
            status: { $in: ['Assigned', 'CheckedIn'] } }, opt);
          if (active) throw new ApiError('CONFLICT', 'Reassign upcoming departures first.');
          await ctx.db.collection(C.authTokens).updateMany({ userId: user._id, type: 'Refresh', revokedAt: null }, { $set: { revokedAt: new Date() } }, opt);
        }
        await ctx.db.collection(C.staff).updateOne({ _id }, { $set: { ...(input.status && { status: input.status }), updatedAt: new Date() } }, opt);
        await ctx.db.collection(C.users).updateOne({ _id: user._id }, { $set: { ...(input.name && { name: input.name }),
          ...(input.status && { status: input.status === 'Active' ? 'Active' : 'Disabled' }), updatedAt: new Date() } }, opt);
      }
      await recordAudit({ actorId: actor.id, actorType: 'staff', action: 'staff.updated', targetType: 'staff', targetId: staffId,
        outcome: 'success', correlationId: correlation, detail: { fields: Object.keys(input) } }, ctx);
    });
    return ok({ id: staffId }, { requestId: correlation });
  } catch (error) { return fail(error, correlation); }
}

export async function DELETE(request: Request, { params }: { params: Promise<{ staffId: string }> }) {
  const correlation = correlationId(request);
  try {
    const actor = await requireAdminActor(request);
    const { staffId } = await params;
    if (!ObjectId.isValid(staffId)) throw new ApiError('NOT_FOUND', 'Staff member not found.');

    await transaction(async ctx => {
      const _id = new ObjectId(staffId);
      const opt = { session: ctx.session };
      const staff = await ctx.db.collection(C.staff).findOne(
        { _id, deletedAt: { $exists: false } },
        opt,
      );
      if (!staff) throw new ApiError('NOT_FOUND', 'Staff member not found.');

      const activeAssignment = await ctx.db.collection(C.staffAssignments).findOne({
        staffId: _id,
        endsAt: { $gte: new Date() },
        status: { $in: ['Assigned', 'CheckedIn'] },
      }, opt);
      if (activeAssignment) {
        throw new ApiError('CONFLICT', 'Reassign upcoming departures before deleting this staff member.');
      }

      const now = new Date();
      await ctx.db.collection(C.staff).updateOne(
        { _id, deletedAt: { $exists: false } },
        { $set: { status: 'Disabled', disabledAt: now, deletedAt: now, deletedBy: new ObjectId(actor.id), updatedAt: now } },
        opt,
      );

      const userId = staff.userId as ObjectId;
      const user = await ctx.db.collection(C.users).findOne({ _id: userId }, opt);
      if (user) {
        await ctx.db.collection(C.users).updateOne(
          { _id: userId },
          { $set: { status: 'Disabled', updatedAt: now } },
          opt,
        );
        await ctx.db.collection(C.authTokens).updateMany(
          { userId, type: { $in: ['Refresh', 'StaffInvite'] }, revokedAt: null },
          { $set: { revokedAt: now } },
          opt,
        );
      }

      await recordAudit({
        actorId: actor.id,
        actorType: 'staff',
        actorRole: actor.role,
        action: 'staff.deleted',
        targetType: 'staff',
        targetId: staffId,
        outcome: 'success',
        correlationId: correlation,
        detail: { employeeCode: staff.employeeCode, status: 'Disabled', historyPreserved: true },
      }, ctx);
    });

    return ok({ id: staffId, deleted: true }, { requestId: correlation });
  } catch (error) {
    return fail(error, correlation);
  }
}
