import { ObjectId, type ClientSession, type Db } from 'mongodb';
import { z } from 'zod';
import { COLLECTIONS as C } from '../db/collection-names';
import { getDatabase } from '../db/get-database';
import { sessionActor } from './admin-actor';
import { ApiError, ok, withApi } from './api-envelope';
import { recordAudit } from './audit';
import { parseJsonBody } from './validate';

const id = z.string().regex(/^[a-f\d]{24}$/i).transform(value => new ObjectId(value));
type Actor = Awaited<ReturnType<typeof sessionActor>>;
type Context = { db: Db; session: ClientSession };

async function checkAccess(ctx: Context, actor: Actor, departureId: ObjectId, manager: boolean) {
  if (!await ctx.db.collection(C.departures).findOne({ _id: departureId }, { session: ctx.session, projection: { _id: 1 } })) {
    throw new ApiError('NOT_FOUND', 'Departure not found.');
  }
  if (actor.roles.includes('Admin')) return;
  if (manager && !actor.roles.includes('TourManager')) throw new ApiError('FORBIDDEN', 'Manager access required.');
  const staff = await ctx.db.collection(C.staff).findOne({ userId: new ObjectId(actor.id), status: 'Active' }, { session: ctx.session });
  const assigned = staff && await ctx.db.collection(C.staffAssignments).findOneAndUpdate({ departureId, staffId: staff._id,
    status: { $in: ['Assigned', 'CheckedIn'] } }, { $inc: { operationsVersion: 1 } }, { session: ctx.session });
  if (!assigned) throw new ApiError('FORBIDDEN', 'This departure is not assigned to you.');
}

async function notify(ctx: Context, recipientUserId: ObjectId, type: string, subjectId: ObjectId, body: string) {
  const now = new Date();
  await ctx.db.collection(C.notifications).insertOne({ recipientUserId, eventId: new ObjectId().toHexString(), subjectType: type,
    subjectId: subjectId.toHexString(), templateKey: type, channel: 'InApp', status: 'Sent', body, sentAt: now,
    attemptCount: 1, createdAt: now, updatedAt: now }, { session: ctx.session });
}

function mutation<T extends z.ZodTypeAny>(action: string, schema: T,
  operation: (ctx: Context, actor: Actor, input: z.infer<T>, request: Request) => Promise<ObjectId>) {
  return withApi(async (request, correlation) => {
    const actor = await sessionActor(request);
    const input = await parseJsonBody(request, schema);
    const db = await getDatabase();
    const target = await db.client.withSession(session => session.withTransaction(async () => {
      const ctx = { db, session };
      const target = await operation(ctx, actor, input, request);
      await recordAudit({ actorId: actor.id, actorType: 'staff', action, targetType: action.split('.')[0],
        targetId: target.toHexString(), outcome: 'success', correlationId: correlation }, ctx);
      return target;
    }));
    return ok({ id: target }, { requestId: correlation });
  });
}

const title = z.string().trim().min(1).max(180);
const description = z.string().trim().min(3).max(4000);
const taskSchema = z.object({ departureId: id, assignedTo: id, title, description: description.optional(),
  priority: z.enum(['Low', 'Normal', 'High', 'Critical']).default('Normal'), dueAt: z.string().datetime({ offset: true }).transform(s => new Date(s)) }).strict();

export const createTask = mutation('task.created', taskSchema, async (ctx, actor, input) => {
  await checkAccess(ctx, actor, input.departureId, true);
  if (input.dueAt <= new Date()) throw new ApiError('VALIDATION_ERROR', 'Due date must be in the future.');
  const staff = await ctx.db.collection(C.staff).findOne({ userId: input.assignedTo, status: 'Active' }, { session: ctx.session });
  if (!staff || !await ctx.db.collection(C.staffAssignments).findOne({ staffId: staff._id, departureId: input.departureId,
    status: { $in: ['Assigned', 'CheckedIn'] } }, { session: ctx.session })) throw new ApiError('CONFLICT', 'Assignee is not on this roster.');
  const now = new Date();
  const { insertedId } = await ctx.db.collection(C.tasks).insertOne({ ...input, assignedBy: new ObjectId(actor.id),
    status: 'Pending', createdAt: now, updatedAt: now }, { session: ctx.session });
  await notify(ctx, input.assignedTo, 'task.assigned', insertedId, input.title);
  return insertedId;
});

export const listTasks = withApi(async (request, requestId) => {
  const actor = await sessionActor(request);
  const db = await getDatabase();
  const staff = await db.collection(C.staff).findOne({ userId: new ObjectId(actor.id), status: 'Active' });
  const admin = actor.roles.includes('Admin');
  if (!staff && !admin) throw new ApiError('FORBIDDEN', 'Staff access required.');
  const assigned = staff && await db.collection(C.staffAssignments).distinct('departureId', { staffId: staff._id, status: { $in: ['Assigned', 'CheckedIn'] } });
  const requestedDeparture = new URL(request.url).searchParams.get('departureId');
  const parsedDeparture = requestedDeparture ? id.safeParse(requestedDeparture) : null;
  if (requestedDeparture && !parsedDeparture?.success) {
    throw new ApiError('VALIDATION_ERROR', 'Invalid departure filter.');
  }
  if (
    parsedDeparture?.success &&
    !admin &&
    !assigned?.some((departureId) => departureId.equals(parsedDeparture.data))
  ) {
    throw new ApiError('FORBIDDEN', 'This departure is not assigned to you.');
  }
  const filter = admin
    ? (parsedDeparture?.success ? { departureId: parsedDeparture.data } : {})
    : {
        departureId: parsedDeparture?.success
          ? parsedDeparture.data
          : { $in: assigned ?? [] },
        ...(!actor.roles.includes('TourManager') && { assignedTo: new ObjectId(actor.id) }),
      };
  const tasks = await db.collection(C.tasks).find(filter).sort({ dueAt: 1 }).toArray();
  return ok(tasks.map((task) => ({
    id: task._id.toHexString(),
    departureId: task.departureId instanceof ObjectId ? task.departureId.toHexString() : null,
    assignedTo: (task.assignedTo as ObjectId).toHexString(),
    assignedBy: (task.assignedBy as ObjectId).toHexString(),
    title: task.title as string,
    description: (task.description as string | undefined) ?? '',
    status: task.status as string,
    priority: task.priority as string,
    dueAt: (task.dueAt as Date).toISOString(),
    updatedAt: (task.updatedAt as Date).toISOString(),
  })), { requestId });
});

const taskStatus = z.object({
  status: z.enum(['Pending', 'InProgress', 'Completed', 'Blocked']), blockedReason: description.optional(),
}).strict();
const taskEdit = taskSchema.pick({ title: true, description: true, dueAt: true, priority: true }).partial()
  .strict().refine(input => Object.keys(input).length > 0);
export const updateTask = mutation('task.updated', z.union([taskStatus, taskEdit]), async (ctx, actor, input, request) => {
  const value = new URL(request.url).pathname.split('/').filter(Boolean).at(-1);
  const parsed = id.safeParse(value);
  if (!parsed.success) throw new ApiError('NOT_FOUND', 'Task not found.');
  const tasks = ctx.db.collection(C.tasks);
  const task = await tasks.findOne({ _id: parsed.data }, { session: ctx.session });
  if (!task) throw new ApiError('NOT_FOUND', 'Task not found.');
  await checkAccess(ctx, actor, task.departureId, !('status' in input) || !task.assignedTo.equals(actor.id));
  if (!('status' in input)) {
    if (input.dueAt && input.dueAt <= new Date()) throw new ApiError('VALIDATION_ERROR', 'Due date must be in the future.');
    await tasks.updateOne({ _id: task._id }, { $set: { ...input, updatedAt: new Date() } }, { session: ctx.session });
    return task._id;
  }
  if (input.status === 'Blocked' && !input.blockedReason) throw new ApiError('VALIDATION_ERROR', 'A blocked reason is required.');
  await tasks.updateOne({ _id: task._id }, { $set: { status: input.status, blockedReason: input.status === 'Blocked' ? input.blockedReason : null,
    completedAt: input.status === 'Completed' ? new Date() : null, updatedAt: new Date() } }, { session: ctx.session });
  if (input.status === 'Completed' && task.status !== 'Completed') await notify(ctx, task.assignedBy, 'task.completed', task._id, task.title);
  return task._id;
});

export const deleteTask = withApi(async (request, correlation) => {
  const actor = await sessionActor(request);
  const parsed = id.safeParse(new URL(request.url).pathname.split('/').filter(Boolean).at(-1));
  if (!parsed.success) throw new ApiError('NOT_FOUND', 'Task not found.');
  const db = await getDatabase();
  await db.client.withSession(session => session.withTransaction(async () => {
    const task = await db.collection(C.tasks).findOne({ _id: parsed.data }, { session });
    if (!task) throw new ApiError('NOT_FOUND', 'Task not found.');
    await checkAccess({ db, session }, actor, task.departureId, true);
    await db.collection(C.tasks).deleteOne({ _id: task._id }, { session });
    await recordAudit({ actorId: actor.id, actorType: 'staff', action: 'task.deleted', targetType: 'task',
      targetId: task._id.toHexString(), outcome: 'success', correlationId: correlation }, { db, session });
  }));
  return ok({ deleted: true }, { requestId: correlation });
});

export const broadcast = mutation('announcement.created', z.object({ departureId: id, title, body: description }).strict(),
  async (ctx, actor, input) => {
    await checkAccess(ctx, actor, input.departureId, true);
    const now = new Date();
    const opt = { session: ctx.session };
    const { insertedId } = await ctx.db.collection(C.announcements).insertOne({ ...input, createdBy: new ObjectId(actor.id),
      audienceType: 'Departure', publishedAt: now, createdAt: now, updatedAt: now }, opt);
    const staffIds = await ctx.db.collection(C.staffAssignments).distinct('staffId', { departureId: input.departureId,
      status: { $in: ['Assigned', 'CheckedIn'] } }, opt);
    const users = await ctx.db.collection(C.staff).distinct('userId', { _id: { $in: staffIds }, status: 'Active' }, opt);
    for (const user of users) await notify(ctx, user, 'announcement', insertedId, input.body);
    return insertedId;
  });

export const reportIncident = mutation('incident.reported', z.object({ departureId: id, category: title,
  description, severity: z.enum(['Normal', 'High', 'Critical']), mediaIds: z.array(id).max(4).default([]) }).strict(),
  async (ctx, actor, input) => {
    await checkAccess(ctx, actor, input.departureId, false);
    const actorId = new ObjectId(actor.id);
    const count = await ctx.db.collection(C.mediaAssets).countDocuments({ _id: { $in: input.mediaIds }, ownerUserId: actorId,
      provider: 'Cloudinary', resourceType: 'image', visibility: 'Private', status: 'Approved' }, { session: ctx.session });
    if (count !== input.mediaIds.length) throw new ApiError('VALIDATION_ERROR', 'Invalid private incident image.');
    const now = new Date();
    const critical = input.severity === 'Critical';
    const { insertedId } = await ctx.db.collection(C.incidents).insertOne({ ...input, reportedBy: actorId,
      status: critical ? 'Escalated' : 'Open', escalatedAt: critical ? now : null, createdAt: now, updatedAt: now }, { session: ctx.session });
    return insertedId;
  });
