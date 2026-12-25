import { Long, ObjectId, type ClientSession, type Db, type Document } from 'mongodb';
import { z } from 'zod';
import { createHash } from 'node:crypto';
import { COLLECTIONS as C } from '../db/collection-names';
import { getDatabase } from '../db/get-database';
import { sessionActor } from './admin-actor';
import { ApiError, correlationId, fail, ok } from './api-envelope';
import { recordAudit } from './audit';
import { parseJsonBody } from './validate';
import { listItineraryDays } from '../itinerary/itinerary-repository';

const id = z.string().regex(/^[0-9a-f]{24}$/i);
const status = z.enum(['upcoming', 'in_progress', 'done']);
type Context = { db: Db; session: ClientSession; actor: Awaited<ReturnType<typeof sessionActor>>;
  read: <T extends z.ZodTypeAny>(schema: T) => Promise<z.infer<T>>;
  departure: Document; assignment: Document | null; correlation: string };
type Handler = (request: Request, ctx: Context) => Promise<unknown>;
type Params = { params: Promise<{ departureId: string }> };

function scoped(access: 'admin' | 'assigned' | 'either', handle: Handler) {
  return async (request: Request, params: Params) => {
    const correlation = correlationId(request);
    try {
      const actor = await sessionActor(request);
      const db = await getDatabase();
      const { departureId } = await params.params;
      if (!id.safeParse(departureId).success) throw new ApiError('NOT_FOUND', 'Departure not found.');
      const _id = new ObjectId(departureId);
      const admin = actor.roles.includes('Admin');
      // Mongo may retry the transaction. Read the HTTP stream only once.
      let body: Promise<unknown> | undefined;
      function read<T extends z.ZodTypeAny>(schema: T): Promise<z.infer<T>> {
        body ??= parseJsonBody(request, schema);
        return body as Promise<z.infer<T>>;
      }
      const result = await db.client.withSession(session => session.withTransaction(async () => {
        const write = request.method !== 'GET';
        let assignment = null;
        if (access === 'assigned' || !admin) {
          if (access === 'admin' || !actor.roles.some(role => ['Guide', 'TourManager', 'Staff'].includes(role))) {
            throw new ApiError('FORBIDDEN', 'Departure access denied.');
          }
          const staff = await db.collection(C.staff).findOne({ userId: new ObjectId(actor.id), status: 'Active' }, { session });
          const filter = { staffId: staff?._id, departureId: _id, status: { $in: ['Assigned', 'CheckedIn'] } };
          if (staff) assignment = write
            ? await db.collection(C.staffAssignments).findOneAndUpdate(filter, { $inc: { operationsVersion: 1 } }, { session })
            : await db.collection(C.staffAssignments).findOne(filter, { session });
          if (!assignment) throw new ApiError('FORBIDDEN', 'This departure is not assigned to you.');
        }
        const departure = await db.collection(C.departures).findOne({ _id }, { session });
        if (!departure) throw new ApiError('NOT_FOUND', 'Departure not found.');
        return handle(request, { db, session, actor, assignment, departure, correlation, read });
      }));
      return ok(result, { requestId: correlation });
    } catch (error) {
      if (error instanceof ApiError && error.status === 403) {
        const actor = await sessionActor(request).catch(() => null);
        await recordAudit({ actorId: actor?.id, actorType: 'user', action: 'departure.denied',
          targetType: 'departure', targetId: (await params.params).departureId, outcome: 'failure', correlationId: correlation });
      }
      return fail(error, correlation);
    }
  };
}

async function audit(ctx: Context, action: string, detail?: Record<string, unknown>) {
  await recordAudit({ actorId: ctx.actor.id, actorType: 'staff', action, targetType: 'departure',
    targetId: ctx.departure._id.toHexString(), correlationId: ctx.correlation, outcome: 'success', detail }, ctx);
}

export const assign = scoped('admin', async (request, ctx) => {
  const input = await ctx.read(z.object({ staffId: id,
    assignmentRole: z.enum(['LeadGuide', 'SupportGuide', 'Coordinator', 'SupportStaff']),
    overrideReason: z.string().trim().min(1).max(500).optional() }));
  const { db, session, departure } = ctx;
  if (['Completed', 'Cancelled'].includes(departure.status)) throw new ApiError('CONFLICT', 'Departure is closed.');
  const staffId = new ObjectId(input.staffId);
  // Serialize overlapping assignment decisions for the same staff member.
  const staff = await db.collection(C.staff).findOneAndUpdate({ _id: staffId, status: 'Active' },
    { $inc: { scheduleVersion: 1 } }, { session });
  if (!staff) throw new ApiError('NOT_FOUND', 'Active staff member not found.');
  const assignments = db.collection(C.staffAssignments);
  const previous = await assignments.findOne({ staffId, departureId: departure._id }, { session });
  if (previous && previous.status !== 'Cancelled') throw new ApiError('CONFLICT', 'Staff member already assigned.');
  const overlap = await assignments.findOne({ staffId, status: { $in: ['Assigned', 'CheckedIn'] },
    startsAt: { $lt: departure.endDate }, endsAt: { $gt: departure.startDate } }, { session });
  if (overlap && !input.overrideReason) throw new ApiError('CONFLICT', 'Staff member has an overlapping assignment.');
  const now = new Date();
  const assignment = await assignments.findOneAndUpdate({ staffId, departureId: departure._id }, {
    $set: { assignmentRole: input.assignmentRole, startsAt: departure.startDate, endsAt: departure.endDate,
      assignedBy: new ObjectId(ctx.actor.id), status: 'Assigned', checkedInAt: null, updatedAt: now },
    $setOnInsert: { createdAt: now },
  }, { session, upsert: true, returnDocument: 'after' });
  await audit(ctx, 'departure.staff.assigned', { staffId: input.staffId, overrideReason: input.overrideReason });
  return { id: assignment!._id };
});

export const unassign = scoped('admin', async (request, ctx) => {
  const input = await ctx.read(z.object({ staffId: id }).strict());
  const assignment = await ctx.db.collection(C.staffAssignments).findOne({
    staffId: new ObjectId(input.staffId),
    departureId: ctx.departure._id,
    status: 'Assigned',
  }, { session: ctx.session });
  if (!assignment) throw new ApiError('NOT_FOUND', 'Active staff assignment not found.');
  if (ctx.departure.startDate <= new Date()) {
    throw new ApiError('CONFLICT', 'A departure that has started cannot be unassigned.');
  }
  const result = await ctx.db.collection(C.staffAssignments).updateOne(
    { _id: assignment._id, status: 'Assigned' },
    { $set: { status: 'Cancelled', updatedAt: new Date() } },
    { session: ctx.session },
  );
  if (!result.modifiedCount) throw new ApiError('CONFLICT', 'The staff assignment changed. Refresh and try again.');
  await audit(ctx, 'departure.staff.unassigned', { staffId: input.staffId });
  return { id: assignment._id };
});

export const checkIn = scoped('assigned', async (_request, ctx) => {
  const assignment = ctx.assignment!;
  if (assignment.checkedInAt) return { checkedInAt: assignment.checkedInAt };
  const now = new Date();
  const earliest = ctx.departure.checkInOpensAt ?? new Date(+assignment.startsAt - 12 * 3600000);
  if (now < earliest || now > assignment.endsAt || ['Cancelled', 'Completed'].includes(ctx.departure.status)) {
    throw new ApiError('CONFLICT', 'Duty check-in is outside the departure window.');
  }
  await ctx.db.collection(C.staffAssignments).updateOne({ _id: assignment._id },
    { $set: { status: 'CheckedIn', checkedInAt: now, updatedAt: now } }, { session: ctx.session });
  await audit(ctx, 'departure.staff.checked-in');
  return { checkedInAt: now };
});

export const staffItinerary = scoped('assigned', async (_request, ctx) => {
  const packageId = ctx.departure.packageId as ObjectId;
  const packageDetails = await ctx.db.collection(C.packages).findOne(
    { _id: packageId },
    { projection: { title: 1, destination: 1, durationDays: 1, inclusions: 1 } },
  );
  if (!packageDetails) throw new ApiError('NOT_FOUND', 'Tour package not found.');
  const durationDays = packageDetails.durationDays instanceof Long
    ? packageDetails.durationDays.toNumber()
    : packageDetails.durationDays;
  if (typeof durationDays !== 'number' || !Number.isInteger(durationDays)) {
    throw new ApiError('SERVICE_ERROR', 'Stored tour duration is invalid.');
  }
  return {
    packageId: packageId.toHexString(),
    title: packageDetails.title as string,
    destination: packageDetails.destination as string,
    durationDays,
    inclusions: (packageDetails.inclusions as string[]) ?? [],
    days: await listItineraryDays(ctx.db, packageId.toHexString()),
  };
});

export const lifecycle = scoped('either', async (request, ctx) => {
  if (!ctx.actor.roles.some(role => ['Admin', 'TourManager'].includes(role))) throw new ApiError('FORBIDDEN', 'Manager role required.');
  const input = await ctx.read(z.object({ status: z.enum(['InProgress', 'Completed']) }));
  const previous = input.status === 'InProgress' ? 'Scheduled' : 'InProgress';
  const result = await ctx.db.collection(C.departures).updateOne({ _id: ctx.departure._id, status: previous },
    { $set: { status: input.status, updatedAt: new Date() } }, { session: ctx.session });
  if (!result.modifiedCount) throw new ApiError('CONFLICT', 'Invalid departure transition.');
  await audit(ctx, 'departure.transition', { previous, status: input.status });
  return { status: input.status };
});

export const manifest = scoped('either', async (_request, { db, session, departure }) => {
  const bookings = await db.collection(C.bookings).distinct('_id', { departureId: departure._id, status: 'Confirmed' }, { session });
  return db.collection(C.participants).find({ departureId: departure._id, bookingId: { $in: bookings } },
    { session, projection: { name: 1, type: 1, roomLabel: 1, seatLabel: 1, arrivalStatus: 1, bookingId: 1 } }).toArray();
});

export const attendance = scoped('either', async (request, ctx) => {
  const key = request.headers.get('idempotency-key');
  if (!key || key.length > 160) throw new ApiError('VALIDATION_ERROR', 'Idempotency-Key is required.');
  const input = await ctx.read(z.object({ checkpointId: id, entries: z.array(z.object({
    participantId: id, status: z.enum(['Present', 'Absent']),
  }).strict()).min(1).max(500) }).strict());
  if (new Set(input.entries.map(row => row.participantId)).size !== input.entries.length) throw new ApiError('VALIDATION_ERROR', 'Duplicate participant.');
  const opt = { session: ctx.session };
  const departureId = ctx.departure._id;
  const _id = createHash('sha256').update(JSON.stringify([ctx.actor.id, departureId, key])).digest('hex');
  const payload = createHash('sha256').update(JSON.stringify(input)).digest('hex');
  const snapshots = ctx.db.collection<{ _id: string; payload: string; entries: typeof input.entries; departureId: ObjectId;
    checkpointId: ObjectId; createdAt: Date; recordedBy: ObjectId }>('attendanceSnapshots');
  const previous = await snapshots.findOne({ _id }, opt);
  if (previous) {
    if (previous.payload !== payload) throw new ApiError('CONFLICT', 'Key already used for a different roll call.');
    return { id: _id, entries: previous.entries };
  }
  if (!await ctx.db.collection('departureCheckpoints').findOne({ _id: new ObjectId(input.checkpointId), departureId }, opt)) {
    throw new ApiError('NOT_FOUND', 'Checkpoint not found on departure.');
  }
  const bookings = await ctx.db.collection(C.bookings).distinct('_id', { departureId, status: 'Confirmed' }, opt);
  for (const entry of input.entries) {
    const result = await ctx.db.collection(C.participants).updateOne({ _id: new ObjectId(entry.participantId),
      departureId, bookingId: { $in: bookings } }, { $set: { arrivalStatus: entry.status, updatedAt: new Date() } }, opt);
    if (!result.matchedCount) throw new ApiError('NOT_FOUND', 'Participant not on confirmed manifest.');
  }
  await snapshots.insertOne({ _id, departureId, payload, checkpointId: new ObjectId(input.checkpointId),
    entries: input.entries, recordedBy: new ObjectId(ctx.actor.id), createdAt: new Date() }, opt);
  await audit(ctx, 'attendance.recorded', { snapshot: _id, count: input.entries.length });
  return { id: _id, entries: input.entries };
});

export const allocate = scoped('either', async (_request, ctx) => {
  if (!ctx.actor.roles.some(role => ['Admin', 'TourManager'].includes(role))) throw new ApiError('FORBIDDEN', 'Manager role required.');
  const input = await ctx.read(z.object({ participantId: id, seatLabel: z.string().trim().min(1).max(32).optional(),
    roomLabel: z.string().trim().min(1).max(32).optional() }).strict().refine(row => row.roomLabel || row.seatLabel));
  const opt = { session: ctx.session };
  const departureId = ctx.departure._id;
  // Concurrent allocations on one departure must observe each other's capacity decisions.
  await ctx.db.collection(C.departures).updateOne({ _id: departureId }, { $inc: { allocationVersion: 1 } }, opt);
  const participants = ctx.db.collection(C.participants);
  const _id = new ObjectId(input.participantId);
  const others = { departureId, _id: { $ne: _id } };
  if (input.roomLabel) {
    const room = (ctx.departure.rooms as { label: string; capacity: number }[] | undefined)?.find(r => r.label === input.roomLabel);
    if (!room || !Number.isInteger(room.capacity) ||
      await participants.countDocuments({ ...others, roomLabel: input.roomLabel }, opt) >= room.capacity) throw new ApiError('CONFLICT', 'Room unavailable or at capacity.');
  }
  if (input.seatLabel && (await participants.findOne({ ...others, seatLabel: input.seatLabel }, opt) ||
    await participants.countDocuments({ ...others, seatLabel: { $type: 'string' } }, opt) >= ctx.departure.capacity)) {
    throw new ApiError('CONFLICT', 'Seat unavailable.');
  }
  const bookings = await ctx.db.collection(C.bookings).distinct('_id', { departureId, status: 'Confirmed' }, opt);
  const result = await participants.updateOne({ _id, departureId, bookingId: { $in: bookings } }, { $set: {
    ...(input.seatLabel && { seatLabel: input.seatLabel }), ...(input.roomLabel && { roomLabel: input.roomLabel }), updatedAt: new Date(),
  } }, opt);
  if (!result.matchedCount) throw new ApiError('NOT_FOUND', 'Participant not on confirmed manifest.');
  await audit(ctx, 'participant.allocated', { participantId: input.participantId });
  return input;
});

function checkpointView(row: Document) {
  const dayNumber = row.dayNumber instanceof Long
    ? row.dayNumber.toNumber()
    : typeof row.dayNumber === 'number' ? row.dayNumber : undefined;
  return {
    id: row._id.toHexString(),
    tourId: row.packageId.toHexString(),
    departureId: row.departureId.toHexString(),
    title: row.title,
    location: row.location,
    scheduledTime: row.scheduledTime,
    ...(dayNumber !== undefined && { dayNumber }),
    ...(typeof row.description === 'string' && { description: row.description }),
    status: row.status,
    updatedAt: row.updatedAt.toISOString(),
    updatedBy: row.updatedBy.toHexString(),
  };
}

const checkpointList: Handler = async (_request, ctx) => {
  const rows = await ctx.db.collection('departureCheckpoints').find({ departureId: ctx.departure._id },
    { session: ctx.session }).sort({ dayNumber: 1, scheduledTime: 1, _id: 1 }).toArray();
  const checkpoints = rows.map(checkpointView);
  const totals = { upcoming: 0, in_progress: 0, done: 0 };
  for (const item of checkpoints) totals[status.parse(item.status)]++;
  return { checkpoints, totals, progress: rows.length ? Math.round(100 * totals.done / rows.length) : 0,
    latestUpdate: checkpoints.map(item => item.updatedAt).sort().at(-1) ?? null };
};
export const staffCheckpoints = scoped('assigned', checkpointList);
export const adminCheckpoints = scoped('admin', checkpointList);

const checkpointCreateSchema = z.object({
  title: z.string().trim().min(1).max(160),
  location: z.string().trim().min(1).max(160),
  scheduledTime: z.string().regex(/^([01]\d|2[0-3]):[0-5]\d$/),
}).strict();

const checkpointAdminUpdateSchema = z.object({
  id,
  title: z.string().trim().min(1).max(160).optional(),
  location: z.string().trim().min(1).max(160).optional(),
  scheduledTime: z.string().regex(/^([01]\d|2[0-3]):[0-5]\d$/).optional(),
  status: status.optional(),
}).strict().refine(
  input => input.title !== undefined || input.location !== undefined ||
    input.scheduledTime !== undefined || input.status !== undefined,
  { message: 'Provide at least one checkpoint field to update.' },
);

const checkpointCreateHandler: Handler = async (_request, ctx) => {
  const input = await ctx.read(checkpointCreateSchema);
  const row = { _id: new ObjectId(), ...input, departureId: ctx.departure._id, packageId: ctx.departure.packageId,
    status: 'upcoming', updatedBy: new ObjectId(ctx.actor.id), updatedAt: new Date() };
  await ctx.db.collection('departureCheckpoints').insertOne(row, { session: ctx.session });
  await audit(ctx, 'checkpoint.created', { id: row._id.toHexString(), status: row.status });
  return checkpointView(row);
};

export const createCheckpoint = scoped('assigned', checkpointCreateHandler);
export const createAdminCheckpoint = scoped('admin', checkpointCreateHandler);

export const updateCheckpoint = scoped('assigned', async (request, ctx) => {
  const input = await ctx.read(z.object({ id, status }).strict());
  const row = await ctx.db.collection('departureCheckpoints').findOneAndUpdate({
    _id: new ObjectId(input.id), departureId: ctx.departure._id,
  }, { $set: { status: input.status, updatedBy: new ObjectId(ctx.actor.id), updatedAt: new Date() } },
  { session: ctx.session, returnDocument: 'after' });
  if (!row) throw new ApiError('NOT_FOUND', 'Checkpoint not found on this departure.');
  await audit(ctx, 'checkpoint.updated', input);
  return checkpointView(row);
});

export const updateAdminCheckpoint = scoped('admin', async (request, ctx) => {
  const input = await ctx.read(checkpointAdminUpdateSchema);
  const { id: checkpointId, ...changes } = input;
  const row = await ctx.db.collection('departureCheckpoints').findOneAndUpdate({
    _id: new ObjectId(checkpointId), departureId: ctx.departure._id,
  }, {
    $set: { ...changes, updatedBy: new ObjectId(ctx.actor.id), updatedAt: new Date() },
  }, { session: ctx.session, returnDocument: 'after' });
  if (!row) throw new ApiError('NOT_FOUND', 'Checkpoint not found on this departure.');
  await audit(ctx, 'checkpoint.admin.updated', {
    id: checkpointId,
    fields: Object.keys(changes),
  });
  return checkpointView(row);
});
