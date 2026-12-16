import { Long, ObjectId, type ClientSession, type Db, type Document } from 'mongodb';
import { COLLECTIONS } from '../db/collection-names';
import { ApiError } from '../server/api-envelope';
import type {
  ItineraryDayCreateInput,
  ItineraryDayUpdateInput,
} from './itinerary-validation';

export type ItineraryDayDto = {
  id: string;
  packageId: string;
  dayNumber: number;
  title: string;
  titleBn: string | null;
  body: string;
  bodyBn: string | null;
  location: string | null;
  mediaIds: string[];
  slots: Array<{ time: string; window: string; activity: string }>;
  createdAt: string;
  updatedAt: string;
};

export async function insertInitialItinerary(
  db: Db,
  packageId: ObjectId,
  days: Array<Omit<ItineraryDayCreateInput, 'dayNumber'>>,
  now: Date,
  session: ClientSession,
): Promise<void> {
  if (!days.length) return;
  await db.collection(COLLECTIONS.itineraryDays).insertMany(
    days.map((day, index) => ({
      packageId,
      dayNumber: Long.fromNumber(index + 1),
      title: day.title,
      titleBn: day.titleBn ?? null,
      body: day.body,
      bodyBn: day.bodyBn ?? null,
      location: day.location ?? null,
      mediaIds: day.mediaIds.map((id) => new ObjectId(id)),
      slots: day.slots,
      createdAt: now,
      updatedAt: now,
    })),
    { session },
  );
}

export async function insertItineraryCheckpoints(
  db: Db,
  input: {
    packageId: ObjectId;
    departureId: ObjectId;
    actorId: ObjectId;
    meetingPoint: string;
    days: Array<Omit<ItineraryDayCreateInput, 'dayNumber'>>;
    now: Date;
    session: ClientSession;
  },
): Promise<void> {
  const checkpoints = input.days.flatMap((day, index) =>
    day.slots.map((slot) => ({
      packageId: input.packageId,
      departureId: input.departureId,
      dayNumber: Long.fromNumber(index + 1),
      title: slot.window,
      description: slot.activity,
      location: day.location?.trim() || input.meetingPoint,
      scheduledTime: slot.time,
      status: 'upcoming',
      updatedBy: input.actorId,
      updatedAt: input.now,
    })),
  );
  if (checkpoints.length) {
    await db.collection(COLLECTIONS.departureCheckpoints).insertMany(checkpoints, {
      session: input.session,
    });
  }
}

type EditablePackage = { id: ObjectId; durationDays: number };

function exactInteger(value: unknown): number {
  if (value instanceof Long) return value.toNumber();
  if (typeof value === 'number' && Number.isInteger(value)) return value;
  throw new ApiError('SERVICE_ERROR', 'Stored itinerary order is invalid.');
}

function objectId(value: string, resource: 'Package' | 'Itinerary day'): ObjectId {
  if (!ObjectId.isValid(value)) throw new ApiError('NOT_FOUND', `${resource} not found.`);
  return new ObjectId(value);
}

function toDto(document: Document): ItineraryDayDto {
  return {
    id: (document._id as ObjectId).toHexString(),
    packageId: (document.packageId as ObjectId).toHexString(),
    dayNumber: exactInteger(document.dayNumber),
    title: document.title as string,
    titleBn: (document.titleBn as string | null) ?? null,
    body: document.body as string,
    bodyBn: (document.bodyBn as string | null) ?? null,
    location: (document.location as string | null) ?? null,
    mediaIds: ((document.mediaIds as ObjectId[]) ?? []).map((id) => id.toHexString()),
    slots: ((document.slots as Document[]) ?? []).map((slot) => ({
      time: slot.time as string,
      window: slot.window as string,
      activity: slot.activity as string,
    })),
    createdAt: (document.createdAt as Date).toISOString(),
    updatedAt: (document.updatedAt as Date).toISOString(),
  };
}

async function requirePackage(
  db: Db,
  id: string,
  editable: boolean,
  session?: ClientSession,
): Promise<EditablePackage> {
  const _id = objectId(id, 'Package');
  const document = await db.collection(COLLECTIONS.packages).findOne(
    { _id },
    { projection: { status: 1, durationDays: 1 }, session },
  );
  if (!document) throw new ApiError('NOT_FOUND', 'Package not found.');
  if (editable && document.status !== 'Draft') {
    throw new ApiError('CONFLICT', 'Only draft package itineraries can be changed.');
  }
  return { id: _id, durationDays: exactInteger(document.durationDays) };
}

function itineraryUpdate(input: ItineraryDayUpdateInput, now: Date): Document {
  const update: Document = { updatedAt: now };
  if (input.title !== undefined) update.title = input.title;
  if (input.titleBn !== undefined) update.titleBn = input.titleBn;
  if (input.body !== undefined) update.body = input.body;
  if (input.bodyBn !== undefined) update.bodyBn = input.bodyBn;
  if (input.location !== undefined) update.location = input.location;
  if (input.mediaIds !== undefined) {
    update.mediaIds = input.mediaIds.map((id) => new ObjectId(id));
  }
  if (input.slots !== undefined) update.slots = input.slots;
  return update;
}

async function listByPackage(db: Db, packageId: ObjectId, session?: ClientSession): Promise<ItineraryDayDto[]> {
  const documents = await db
    .collection(COLLECTIONS.itineraryDays)
    .find({ packageId }, { session })
    .sort({ dayNumber: 1, _id: 1 })
    .toArray();
  return documents.map(toDto);
}

export function planItineraryOrder(existingIds: string[], orderedIds: string[]): Array<{ id: string; dayNumber: number }> {
  if (
    existingIds.length !== orderedIds.length ||
    new Set(orderedIds).size !== orderedIds.length ||
    orderedIds.some((id) => !existingIds.includes(id))
  ) {
    throw new ApiError(
      'VALIDATION_ERROR',
      'Reorder must include every itinerary day exactly once.',
      { orderedDayIds: 'Use the complete current itinerary day ID list.' },
    );
  }
  return orderedIds.map((id, index) => ({ id, dayNumber: index + 1 }));
}

export async function listItineraryDays(db: Db, packageId: string): Promise<ItineraryDayDto[]> {
  const packageDocument = await requirePackage(db, packageId, false);
  return listByPackage(db, packageDocument.id);
}

export async function createItineraryDay(
  db: Db,
  packageId: string,
  input: ItineraryDayCreateInput,
  now = new Date(),
): Promise<ItineraryDayDto> {
  const packageDocument = await requirePackage(db, packageId, true);
  const collection = db.collection(COLLECTIONS.itineraryDays);
  const count = await collection.countDocuments({ packageId: packageDocument.id });
  const dayNumber = count + 1;
  if (input.dayNumber !== undefined && input.dayNumber !== dayNumber) {
    throw new ApiError('VALIDATION_ERROR', 'New itinerary days must be appended in contiguous order.', {
      dayNumber: `The next day number is ${dayNumber}. Use reorder after creation to change the order.`,
    });
  }
  if (dayNumber > packageDocument.durationDays) {
    throw new ApiError('CONFLICT', 'Itinerary days cannot exceed the package duration.');
  }
  const document: Document = {
    packageId: packageDocument.id,
    dayNumber: Long.fromNumber(dayNumber),
    title: input.title,
    titleBn: input.titleBn ?? null,
    body: input.body,
    bodyBn: input.bodyBn ?? null,
    location: input.location ?? null,
    mediaIds: input.mediaIds.map((id) => new ObjectId(id)),
    slots: input.slots,
    createdAt: now,
    updatedAt: now,
  };
  try {
    const result = await collection.insertOne(document);
    return toDto({ ...document, _id: result.insertedId });
  } catch (error) {
    if (error && typeof error === 'object' && 'code' in error && error.code === 11000) {
      throw new ApiError('CONFLICT', 'Itinerary order changed concurrently. Refresh and try again.');
    }
    throw error;
  }
}

export async function updateItineraryDay(
  db: Db,
  packageId: string,
  dayId: string,
  input: ItineraryDayUpdateInput,
  now = new Date(),
): Promise<ItineraryDayDto> {
  const packageDocument = await requirePackage(db, packageId, true);
  const _id = objectId(dayId, 'Itinerary day');
  const collection = db.collection(COLLECTIONS.itineraryDays);
  const result = await collection.updateOne(
    { _id, packageId: packageDocument.id },
    { $set: itineraryUpdate(input, now) },
  );
  if (!result.matchedCount) throw new ApiError('NOT_FOUND', 'Itinerary day not found.');
  const updated = await collection.findOne({ _id, packageId: packageDocument.id });
  if (!updated) throw new ApiError('NOT_FOUND', 'Itinerary day not found.');
  return toDto(updated);
}

export async function deleteItineraryDay(
  db: Db,
  packageId: string,
  dayId: string,
  now = new Date(),
): Promise<ItineraryDayDto[]> {
  const session = db.client.startSession();
  try {
    let itinerary: ItineraryDayDto[] = [];
    await session.withTransaction(async () => {
      const packageDocument = await requirePackage(db, packageId, true, session);
      const _id = objectId(dayId, 'Itinerary day');
      const collection = db.collection(COLLECTIONS.itineraryDays);
      const target = await collection.findOne({ _id, packageId: packageDocument.id }, { session });
      if (!target) throw new ApiError('NOT_FOUND', 'Itinerary day not found.');
      const removedDay = exactInteger(target.dayNumber);
      await collection.deleteOne({ _id, packageId: packageDocument.id }, { session });
      const trailing = await collection
        .find({ packageId: packageDocument.id, dayNumber: { $gt: removedDay } }, { session })
        .sort({ dayNumber: 1 })
        .toArray();
      if (trailing.length) {
        await collection.bulkWrite(
          trailing.map((document) => ({
            updateOne: {
              filter: { _id: document._id },
              update: { $set: { dayNumber: Long.fromNumber(exactInteger(document.dayNumber) - 1), updatedAt: now } },
            },
          })),
          { ordered: true, session },
        );
      }
      itinerary = await listByPackage(db, packageDocument.id, session);
    });
    return itinerary;
  } finally {
    await session.endSession();
  }
}

export async function reorderItineraryDays(
  db: Db,
  packageId: string,
  orderedDayIds: string[],
  now = new Date(),
): Promise<ItineraryDayDto[]> {
  const session = db.client.startSession();
  try {
    let itinerary: ItineraryDayDto[] = [];
    await session.withTransaction(async () => {
      const packageDocument = await requirePackage(db, packageId, true, session);
      const collection = db.collection(COLLECTIONS.itineraryDays);
      const current = await collection
        .find({ packageId: packageDocument.id }, { session })
        .sort({ dayNumber: 1 })
        .toArray();
      const plan = planItineraryOrder(
        current.map((day) => (day._id as ObjectId).toHexString()),
        orderedDayIds,
      );
      const temporaryBase = Math.max(100, ...current.map((day) => exactInteger(day.dayNumber))) + current.length;
      await collection.bulkWrite(
        plan.map(({ id }, index) => ({
          updateOne: {
            filter: { _id: new ObjectId(id), packageId: packageDocument.id },
            update: { $set: { dayNumber: Long.fromNumber(temporaryBase + index + 1), updatedAt: now } },
          },
        })),
        { ordered: true, session },
      );
      await collection.bulkWrite(
        plan.map(({ id, dayNumber }) => ({
          updateOne: {
            filter: { _id: new ObjectId(id), packageId: packageDocument.id },
            update: { $set: { dayNumber: Long.fromNumber(dayNumber), updatedAt: now } },
          },
        })),
        { ordered: true, session },
      );
      itinerary = await listByPackage(db, packageDocument.id, session);
    });
    return itinerary;
  } finally {
    await session.endSession();
  }
}
