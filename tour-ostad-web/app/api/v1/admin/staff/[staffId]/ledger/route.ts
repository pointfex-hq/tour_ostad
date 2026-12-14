import { Long, ObjectId } from 'mongodb';
import { z } from 'zod';
import { requireAdminActor } from '@/lib/server/admin-actor';
import { ApiError, correlationId, fail, ok } from '@/lib/server/api-envelope';
import { transaction } from '@/lib/server/accounts';
import { getDatabase } from '@/lib/db/get-database';
import { parseJsonBody } from '@/lib/server/validate';
import { recordAudit } from '@/lib/server/audit';
import { COLLECTIONS as C } from '@/lib/db/collection-names';

const id = z.string().regex(/^[a-f\d]{24}$/i).transform(value => new ObjectId(value));
const status = z.enum(['Pending', 'Approved', 'Disbursed']);
const create = z.object({ departureId: id, category: z.enum(['TourFee', 'Salary', 'Expense']),
  amount: z.number().int().positive().max(Number.MAX_SAFE_INTEGER), currency: z.literal('BDT'), status,
  note: z.string().trim().max(300).optional() }).strict();
const update = z.object({ entryId: id, status }).strict();
async function handle(request: Request, { params }: { params: Promise<{ staffId: string }> }) {
  const correlation = correlationId(request);
  try {
    const actor = await requireAdminActor(request);
    const staff = id.safeParse((await params).staffId);
    if (!staff.success) throw new ApiError('NOT_FOUND', 'Staff member not found.');
    const staffId = staff.data;
    if (request.method === 'GET') {
      const db = await getDatabase();
      return ok(await db.collection('staffDisbursals').find({ staffId }).sort({ createdAt: -1 }).toArray(), { requestId: correlation });
    }
    const body = request.method === 'POST' ? await parseJsonBody(request, create) : await parseJsonBody(request, update);
    const result = await transaction(async ctx => {
      const opt = { session: ctx.session };
      const ledger = ctx.db.collection('staffDisbursals');
      const now = new Date();
      const event = { status: body.status, at: now, by: new ObjectId(actor.id) };
      let entryId: ObjectId;
      if ('entryId' in body) {
        entryId = body.entryId;
        const row = await ledger.findOne({ _id: entryId, staffId }, opt);
        if (!row) throw new ApiError('NOT_FOUND', 'Ledger entry not found.');
        if (row.status === 'Disbursed' || body.status === 'Pending') throw new ApiError('CONFLICT', 'Invalid disbursal transition.');
        await ledger.updateOne({ _id: entryId }, { $set: { status: body.status, updatedAt: now,
          history: [...row.history, event] } }, opt);
      } else {
        const assigned = await ctx.db.collection(C.staffAssignments).findOne({ staffId, departureId: body.departureId, status: { $ne: 'Cancelled' } }, opt);
        if (!assigned) throw new ApiError('CONFLICT', 'Staff member is not on this departure.');
        const row = await ledger.insertOne({ ...body, staffId, amount: { amount: Long.fromNumber(body.amount), currency: 'BDT' },
          history: [event], createdAt: now, updatedAt: now }, opt);
        entryId = row.insertedId;
      }
      await recordAudit({ actorId: actor.id, actorType: 'staff', action: 'ledger.updated', targetType: 'staffDisbursal',
        targetId: entryId.toHexString(), outcome: 'success', correlationId: correlation }, ctx);
      return { id: entryId, status: body.status };
    });
    return ok(result, { requestId: correlation });
  } catch (error) { return fail(error, correlation); }
}
export const GET = handle;
export const POST = handle;
export const PATCH = handle;
