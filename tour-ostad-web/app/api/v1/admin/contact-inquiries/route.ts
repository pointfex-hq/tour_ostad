import { ObjectId } from 'mongodb';
import { z } from 'zod';
import { COLLECTIONS } from '@/lib/db/collection-names';
import { contactInquiryStatusSchema } from '@/lib/contact/contact-inquiry-validation';
import { adminDataOptions, runAdminDataRoute } from '@/lib/server/admin-data-route';
import { recordAudit } from '@/lib/server/audit';
import { parseJsonBody } from '@/lib/server/validate';
import { ApiError } from '@/lib/server/api-envelope';

export const runtime = 'nodejs';
export const dynamic = 'force-dynamic';

export async function GET(request: Request) {
  return runAdminDataRoute(request, 'admin-contact-inquiries-list', async ({ db }) => {
    const records = await db
      .collection(COLLECTIONS.contactInquiries)
      .find({})
      .sort({ createdAt: -1 })
      .limit(100)
      .toArray();
    return {
      data: records.map(({ _id, ...record }) => ({ ...record, id: _id.toString() })),
    };
  });
}

export async function PATCH(request: Request) {
  return runAdminDataRoute(request, 'admin-contact-inquiries-update', async ({ db, actor, correlation }) => {
    const input = await parseJsonBody(
      request,
      z.object({
        id: z.string().regex(/^[a-f0-9]{24}$/),
        status: contactInquiryStatusSchema.optional(),
        adminNotes: z.string().trim().max(2000).optional(),
      }).strict().refine((value) => value.status !== undefined || value.adminNotes !== undefined),
    );
    const result = await db.collection(COLLECTIONS.contactInquiries).updateOne(
      { _id: new ObjectId(input.id) },
      {
        $set: {
          ...(input.status === undefined ? {} : { status: input.status }),
          ...(input.adminNotes === undefined ? {} : { adminNotes: input.adminNotes }),
          updatedAt: new Date(),
        },
      },
    );
    if (!result.matchedCount) throw new ApiError('NOT_FOUND', 'Contact inquiry not found.');
    await recordAudit({
      actorId: actor.id,
      actorType: 'staff',
      actorRole: actor.role,
      action: 'contact-inquiry.updated',
      targetType: 'contactInquiry',
      targetId: input.id,
      outcome: 'success',
      correlationId: correlation,
      detail: { status: input.status },
    });
    return { data: { id: input.id, status: input.status, adminNotes: input.adminNotes } };
  });
}

export function OPTIONS(request: Request) {
  return adminDataOptions(request);
}
