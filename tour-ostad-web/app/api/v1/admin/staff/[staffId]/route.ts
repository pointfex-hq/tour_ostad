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
      z.object({ status: z.enum(['Active', 'Disabled', 'OnLeave']).optional(), name: z.string().trim().min(1).max(120).optional() })
        .strict().refine(value => value.name || value.status)]));
    await transaction(async ctx => {
      const _id = new ObjectId(staffId);
      const opt = { session: ctx.session };
      const staff = await ctx.db.collection(C.staff).findOneAndUpdate({ _id }, { $inc: { scheduleVersion: 1 } }, opt);
      if (!staff) throw new ApiError('NOT_FOUND', 'Staff member not found.');
      const user = await ctx.db.collection(C.users).findOne({ _id: staff.userId }, opt);
      if (!user) throw new ApiError('CONFLICT', 'Staff account is missing.');
      if ('reissue' in input) {
        if (staff.status !== 'InvitationPending') throw new ApiError('CONFLICT', 'Only pending invitations can be reissued.');
        await ctx.db.collection(C.authTokens).updateMany({ userId: user._id, type: 'StaffInvite', revokedAt: null }, { $set: { revokedAt: new Date() } }, opt);
        await emailLink(ctx, user._id, user.email, 'StaffInvite');
      } else {
        if (staff.status === 'InvitationPending') throw new ApiError('CONFLICT', 'Finish invitation setup first.');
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
