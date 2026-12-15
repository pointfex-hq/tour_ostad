import { createCipheriv, createDecipheriv, randomBytes } from 'node:crypto';
import { ObjectId } from 'mongodb';
import { z } from 'zod';
import { sessionActor } from '@/lib/server/admin-actor';
import { ApiError, correlationId, fail, ok } from '@/lib/server/api-envelope';
import { transaction } from '@/lib/server/accounts';
import { parseJsonBody } from '@/lib/server/validate';
import { recordAudit } from '@/lib/server/audit';
import { COLLECTIONS as C } from '@/lib/db/collection-names';
import { getEnv } from '@/lib/server/env';

const contact = z.object({ name: z.string().trim().min(1).max(120), mobile: z.string().regex(/^(?:\+?88)?01[3-9]\d{8}$/) }).strict();
async function handle(request: Request, { params }: { params: Promise<{ participantId: string }> }) {
  const correlation = correlationId(request);
  try {
    const actor = await sessionActor(request);
    if (!actor.roles.some(role => ['Admin', 'TourManager'].includes(role))) throw new ApiError('FORBIDDEN', 'Manager access required.');
    const { participantId } = await params;
    if (!ObjectId.isValid(participantId)) throw new ApiError('NOT_FOUND', 'Participant not found.');
    const input = request.method === 'PATCH' ? await parseJsonBody(request, z.object({ emergencyContact: contact }).strict()) : null;
    const result = await transaction(async ctx => {
      const opt = { session: ctx.session };
      const row = await ctx.db.collection(C.participants).findOne({ _id: new ObjectId(participantId) }, opt);
      if (!row) throw new ApiError('NOT_FOUND', 'Participant not found.');
      if (!actor.roles.includes('Admin')) {
        const staff = await ctx.db.collection(C.staff).findOne({ userId: new ObjectId(actor.id), status: 'Active' }, opt);
        if (!staff || !await ctx.db.collection(C.staffAssignments).findOne({ staffId: staff._id, departureId: row.departureId,
          status: { $in: ['Assigned', 'CheckedIn'] } }, opt)) throw new ApiError('FORBIDDEN', 'Departure not assigned.');
      }
      let details = row.emergencyContact ?? null;
      const key = getEnv().contactKey;
      if (input || row.protectedContact) {
        if (!key || !/^[a-f\d]{64}$/i.test(key)) throw new ApiError('SERVICE_ERROR', 'Contact encryption is not configured.');
        const bytes = Uint8Array.from(Buffer.from(key, 'hex'));
        const aad = new TextEncoder().encode(row._id.toHexString());
        if (input) {
          const iv = Uint8Array.from(randomBytes(12));
          const cipher = createCipheriv('aes-256-gcm', bytes, iv);
          cipher.setAAD(aad);
          const ciphertext = cipher.update(JSON.stringify(input.emergencyContact), 'utf8', 'hex') + cipher.final('hex');
          await ctx.db.collection(C.participants).updateOne({ _id: row._id }, { $set: { protectedContact: {
            iv: Buffer.from(iv).toString('hex'), ciphertext, tag: cipher.getAuthTag().toString('hex'),
          }, updatedAt: new Date() }, $unset: { emergencyContact: '' } }, opt);
          details = input.emergencyContact;
        } else {
          const { iv, tag, ciphertext } = row.protectedContact;
          const cipher = createDecipheriv('aes-256-gcm', bytes, Uint8Array.from(Buffer.from(iv, 'hex')));
          cipher.setAAD(aad);
          cipher.setAuthTag(Uint8Array.from(Buffer.from(tag, 'hex')));
          details = JSON.parse(cipher.update(ciphertext, 'hex', 'utf8') + cipher.final('utf8'));
        }
      }
      await recordAudit({ actorId: actor.id, actorType: 'staff', action: input ? 'contact.updated' : 'contact.viewed',
        targetType: 'participant', targetId: participantId, outcome: 'success', correlationId: correlation }, ctx);
      return { id: participantId, name: row.name, emergencyContact: details && { name: details.name, mobile: '***' + details.mobile.slice(-4) } };
    });
    return ok(result, { requestId: correlation });
  } catch (error) { return fail(error, correlation); }
}
export const GET = handle;
export const PATCH = handle;
