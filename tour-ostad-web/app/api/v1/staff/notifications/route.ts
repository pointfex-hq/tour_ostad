import { ObjectId } from 'mongodb';
import { z } from 'zod';
import { COLLECTIONS as C } from '@/lib/db/collection-names';
import { getDatabase } from '@/lib/db/get-database';
import { ApiError, ok, withApi } from '@/lib/server/api-envelope';
import { sessionActor } from '@/lib/server/admin-actor';
import { parseJsonBody } from '@/lib/server/validate';

const staffRoles = ['Staff', 'Guide', 'TourManager'];

export const GET = withApi(async (request, requestId) => {
  const actor = await sessionActor(request);
  if (!actor.roles.some((role) => staffRoles.includes(role))) {
    throw new ApiError('FORBIDDEN', 'Staff role required.');
  }
  const db = await getDatabase();
  const rows = await db.collection(C.notifications).find({
    recipientUserId: new ObjectId(actor.id),
    channel: 'InApp',
    status: { $in: ['Sent', 'Read'] },
  }).sort({ createdAt: -1 }).limit(100).toArray();

  return ok(rows.map((row) => ({
    id: (row._id as ObjectId).toHexString(),
    subject: (row.subject as string | null) ?? null,
    body: row.body as string,
    templateKey: row.templateKey as string,
    subjectType: row.subjectType as string,
    subjectId: row.subjectId as string,
    status: row.status as string,
    readAt: row.readAt instanceof Date ? row.readAt.toISOString() : null,
    createdAt: (row.createdAt as Date).toISOString(),
    sentAt: row.sentAt instanceof Date ? row.sentAt.toISOString() : null,
    data: row.data ?? null,
  })), { requestId });
});

export const PATCH = withApi(async (request, requestId) => {
  const actor = await sessionActor(request);
  if (!actor.roles.some((role) => staffRoles.includes(role))) {
    throw new ApiError('FORBIDDEN', 'Staff role required.');
  }
  const input = await parseJsonBody(request, z.object({
    id: z.string().regex(/^[a-f\d]{24}$/i),
    action: z.enum(['read', 'unread']),
  }).strict());
  const now = new Date();
  const result = await (await getDatabase()).collection(C.notifications).updateOne({
    _id: new ObjectId(input.id),
    recipientUserId: new ObjectId(actor.id),
    channel: 'InApp',
    status: { $in: ['Sent', 'Read'] },
  }, {
    $set: {
      status: input.action === 'read' ? 'Read' : 'Sent',
      readAt: input.action === 'read' ? now : null,
      updatedAt: now,
    },
  });
  if (!result.matchedCount) throw new ApiError('NOT_FOUND', 'Notification not found.');
  return ok({ id: input.id, status: input.action === 'read' ? 'Read' : 'Sent' }, { requestId });
});
