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
  return ok(await db.collection(C.staff).find({}, { projection: { userId: 1, role: 1, status: 1, employeeCode: 1 } }).toArray(), { requestId });
});

export const POST = withApi(async (request, correlation) => {
  const actor = await requireAdminActor(request);
  const input = await parseJsonBody(request, z.object({ name: z.string().trim().min(1).max(120), email: z.string().trim().email().toLowerCase(),
    mobile: z.string().regex(/^(?:\+?88)?01[3-9]\d{8}$/), employeeCode: z.string().trim().min(1).max(50),
    role: z.enum(['TourManager', 'Guide', 'Staff']) }).strict());
  const id = new ObjectId();
  try {
    await transaction(async ctx => {
      const now = new Date();
      const mobile = '+88' + input.mobile.slice(-11);
      const { insertedId: userId } = await ctx.db.collection(C.users).insertOne({ name: input.name, email: input.email,
        emailNormalized: input.email, mobile, mobileNormalized: mobile, preferredLanguage: 'en', status: 'Unverified',
        createdAt: now, updatedAt: now }, { session: ctx.session });
      await ctx.db.collection(C.staff).insertOne({ _id: id, userId, role: input.role, employeeCode: input.employeeCode,
        invitedBy: new ObjectId(actor.id), status: 'InvitationPending', createdAt: now, updatedAt: now }, { session: ctx.session });
      await emailLink(ctx, userId, input.email, 'StaffInvite');
      await recordAudit({ actorId: actor.id, actorType: 'staff', action: 'staff.invited', targetType: 'staff',
        targetId: id.toHexString(), outcome: 'success', correlationId: correlation }, ctx);
    });
  } catch (error) {
    if (error instanceof MongoServerError && error.code === 11000) throw new ApiError('CONFLICT', 'Staff email, mobile or employee code already registered.');
    throw error;
  }
  return ok({ id, status: 'InvitationPending' }, { requestId: correlation });
});
