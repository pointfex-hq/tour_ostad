import { ObjectId, type Document } from 'mongodb';
import { z } from 'zod';
import { adminDataOptions, runAdminDataRoute } from '@/lib/server/admin-data-route';
import { stages } from '@/lib/custom-plan';
import { COLLECTIONS } from '@/lib/db/collection-names';
import { parseJsonBody } from '@/lib/server/validate';
import { ApiError } from '@/lib/server/api-envelope';
import { recordAudit } from '@/lib/server/audit';

export const runtime = 'nodejs';
export const dynamic = 'force-dynamic';

export async function GET(request: Request) {
  return runAdminDataRoute(request, 'admin-custom-tour-list', async ({ db }) => {
    const cursor = new URL(request.url).searchParams.get('before');
    if (cursor && !ObjectId.isValid(cursor)) throw new ApiError('VALIDATION_ERROR', 'Invalid custom-tour cursor.');
    const filter: Document = cursor ? { _id: { $lt: new ObjectId(cursor) } } : {};
    const documents = await db
        .collection(COLLECTIONS.customTours)
        .find(filter)
        .sort({ _id: -1 })
        .limit(50)
        .toArray();
    return { data: documents.map((document) => {
      const { _id, createdAt, ...fields } = document as Document & { createdAt?: Date };
      return {
        ...fields,
        id: _id.toString(),
        submittedAt: createdAt instanceof Date ? createdAt.toISOString() : null,
        adminNotes: typeof document.adminNotes === 'string' ? document.adminNotes : '',
      };
    }) };
  });
}
export async function PATCH(request: Request) {
  return runAdminDataRoute(request, 'admin-custom-tour-update', async ({ db, actor, correlation }) => {
    const { id, status, previous, adminNotes } = await parseJsonBody(
      request,
      z.object({
        id: z.string().regex(/^[a-f0-9]{24}$/),
        status: z.enum(stages).optional(),
        previous: z.enum(stages).optional(),
        adminNotes: z.string().trim().max(2000).optional(),
      }).strict().refine(
        (value) => value.adminNotes !== undefined || (value.status !== undefined && value.previous !== undefined),
        'Provide a status transition or internal note.',
      ).refine(
        (value) => (value.status === undefined) === (value.previous === undefined),
        'A previous status is required when changing status.',
      ),
    );
    const filter: Document = { _id: new ObjectId(id) };
    const update: Document = { updatedAt: new Date() };
    if (status !== undefined) {
      filter.status = previous;
      update.status = status;
    }
    if (adminNotes !== undefined) update.adminNotes = adminNotes;
    const result = await db
      .collection(COLLECTIONS.customTours)
      .updateOne(
        filter,
        { $set: update },
      );
    if (!result.matchedCount)
      throw new ApiError(status === undefined ? 'NOT_FOUND' : 'CONFLICT', status === undefined ? 'Request not found.' : 'Request changed. Refresh the list.');
    await recordAudit({
      actorId: actor.id,
      actorType: 'staff',
      actorRole: actor.role,
      action: status === undefined ? 'custom-tour.note.updated' : 'custom-tour.status.updated',
      targetType: 'customTour',
      targetId: id,
      outcome: 'success',
      correlationId: correlation,
      detail: status === undefined ? {} : { previous, status },
    });
    return { data: { id, ...(status === undefined ? {} : { status }), ...(adminNotes === undefined ? {} : { adminNotes }) } };
  });
}

export function OPTIONS(request: Request) {
  return adminDataOptions(request);
}
