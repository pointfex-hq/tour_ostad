import { Long, MongoServerError, ObjectId, type ClientSession, type Db, type Document } from 'mongodb';
import { COLLECTIONS } from '../db/collection-names';
import { ApiError } from '../server/api-envelope';
import { deriveDepartureAvailability } from './departure-availability';
import { inclusiveCalendarDays } from './date-range';
import type {
  DepartureCreateInput,
  DepartureStatus,
  DepartureUpdateInput,
} from './departure-validation';

type ParticipantType = 'adult' | 'child' | 'infant';
type PriceMap = Record<ParticipantType, number>;

export type DepartureDto = {
  id: string;
  packageId: string;
  startDate: string;
  endDate: string;
  meetingPoint: string;
  capacity: number;
  confirmedSeats: number;
  heldSeats: number;
  availableSeats: number;
  availability: 'available' | 'limited' | 'sold_out' | 'not_open';
  prices: PriceMap;
  status: DepartureStatus;
  bookingOpensAt: string | null;
  bookingClosesAt: string | null;
  cancellationCutoffHours: number;
  cancellationReason: string | null;
  publishedAt: string | null;
  cancelledAt: string | null;
  createdAt: string;
  updatedAt: string;
};

export type DepartureListResult = {
  departures: DepartureDto[];
  page: number;
  pageSize: number;
  total: number;
  totalPages: number;
};

const participantTypes: ParticipantType[] = ['adult', 'child', 'infant'];
const editableStatuses = new Set<DepartureStatus>(['Draft', 'Published', 'Scheduled']);

function exactInteger(value: unknown, field: string): number {
  if (value instanceof Long) return value.toNumber();
  if (typeof value === 'number' && Number.isInteger(value)) return value;
  throw new ApiError('SERVICE_ERROR', `Stored departure ${field} is invalid.`);
}

function objectId(value: string, resource: 'Package' | 'Departure'): ObjectId {
  if (!ObjectId.isValid(value)) throw new ApiError('NOT_FOUND', `${resource} not found.`);
  return new ObjectId(value);
}

function date(value: string | null | undefined): Date | null {
  return value === null || value === undefined ? null : new Date(value);
}

function iso(value: unknown): string | null {
  return value instanceof Date ? value.toISOString() : null;
}

export function validateDepartureWindow(input: {
  startDate: Date;
  endDate: Date;
  bookingOpensAt: Date | null;
  bookingClosesAt: Date | null;
}): void {
  const fields: Record<string, string> = {};
  if (input.endDate < input.startDate) fields.endDate = 'End date cannot be before start date.';
  if (input.bookingOpensAt && input.bookingOpensAt >= input.startDate) {
    fields.bookingOpensAt = 'Booking must open before departure starts.';
  }
  if (input.bookingClosesAt && input.bookingClosesAt > input.startDate) {
    fields.bookingClosesAt = 'Booking must close no later than departure start.';
  }
  if (input.bookingOpensAt && input.bookingClosesAt && input.bookingOpensAt >= input.bookingClosesAt) {
    fields.bookingWindow = 'Booking opening time must be before closing time.';
  }
  if (Object.keys(fields).length) {
    throw new ApiError('VALIDATION_ERROR', 'Departure dates are inconsistent.', fields);
  }
}

export function assertCapacityAvailable(capacity: number, confirmedSeats: number, heldSeats: number): void {
  const occupied = confirmedSeats + heldSeats;
  if (capacity < occupied) {
    throw new ApiError(
      'CONFLICT',
      `Capacity cannot be lower than ${occupied} occupied or actively held seats.`,
      { capacity: `Use ${occupied} or more.` },
    );
  }
}

export function assertDepartureMatchesDuration(
  startDate: string,
  endDate: string,
  durationDays: number,
): void {
  const actualDays = inclusiveCalendarDays(startDate.slice(0, 10), endDate.slice(0, 10));
  if (actualDays !== durationDays) {
    throw new ApiError(
      'VALIDATION_ERROR',
      'Departure dates must match the package duration.',
      { endDate: `Choose a return date that makes this a ${durationDays}-day trip.` },
    );
  }
}

function assertEditable(status: DepartureStatus): void {
  if (!editableStatuses.has(status)) {
    throw new ApiError('CONFLICT', `${status} departures cannot be edited.`);
  }
}

function toDto(document: Document, prices: PriceMap, heldSeats: number, now: Date): DepartureDto {
  const confirmedSeats = exactInteger(document.confirmedSeats, 'confirmed seat count');
  return {
    id: (document._id as ObjectId).toHexString(),
    packageId: (document.packageId as ObjectId).toHexString(),
    startDate: (document.startDate as Date).toISOString(),
    endDate: (document.endDate as Date).toISOString(),
    meetingPoint: document.meetingPoint as string,
    capacity: exactInteger(document.capacity, 'capacity'),
    confirmedSeats,
    heldSeats,
    ...deriveDepartureAvailability({
      status: document.status as string,
      capacity: exactInteger(document.capacity, 'capacity'),
      confirmedSeats,
      heldSeats,
      bookingOpensAt: (document.bookingOpensAt as Date | null) ?? null,
      bookingClosesAt: (document.bookingClosesAt as Date | null) ?? null,
      now,
    }),
    prices,
    status: document.status as DepartureStatus,
    bookingOpensAt: iso(document.bookingOpensAt),
    bookingClosesAt: iso(document.bookingClosesAt),
    cancellationCutoffHours:
      document.cancellationCutoffHours === undefined
        ? 48
        : exactInteger(document.cancellationCutoffHours, 'cancellation cutoff'),
    cancellationReason: (document.cancellationReason as string | null) ?? null,
    publishedAt: iso(document.publishedAt),
    cancelledAt: iso(document.cancelledAt),
    createdAt: (document.createdAt as Date).toISOString(),
    updatedAt: (document.updatedAt as Date).toISOString(),
  };
}

function priceMap(documents: Document[]): PriceMap {
  const values = new Map<ParticipantType, number>();
  for (const document of documents) {
    const participantType = document.participantType as ParticipantType;
    const amount = (document.amount as Document)?.amount;
    if (participantTypes.includes(participantType)) {
      values.set(participantType, exactInteger(amount, `${participantType} price`));
    }
  }
  if (participantTypes.some((type) => !values.has(type))) {
    throw new ApiError('SERVICE_ERROR', 'Departure price tiers are incomplete.');
  }
  return Object.fromEntries(participantTypes.map((type) => [type, values.get(type)!])) as PriceMap;
}

async function readPriceMap(db: Db, departureId: ObjectId, session?: ClientSession): Promise<PriceMap> {
  const documents = await db
    .collection(COLLECTIONS.priceTiers)
    .find({ departureId }, { session })
    .toArray();
  return priceMap(documents);
}

async function activeHeldSeats(
  db: Db,
  departureId: ObjectId,
  now: Date,
  session?: ClientSession,
): Promise<number> {
  const [result] = await db
    .collection(COLLECTIONS.seatHolds)
    .aggregate(
      [
        { $match: { departureId, status: 'Active', expiresAt: { $gt: now } } },
        { $group: { _id: null, seats: { $sum: '$seatCount' } } },
      ],
      { session },
    )
    .toArray();
  return result ? exactInteger(result.seats, 'held seat count') : 0;
}

export function departureDocument(packageId: ObjectId, input: DepartureCreateInput, now: Date): Document {
  const startDate = new Date(input.startDate);
  const endDate = new Date(input.endDate);
  const bookingOpensAt = date(input.bookingOpensAt);
  const bookingClosesAt = date(input.bookingClosesAt);
  validateDepartureWindow({ startDate, endDate, bookingOpensAt, bookingClosesAt });
  return {
    _id: new ObjectId(),
    packageId,
    startDate,
    endDate,
    meetingPoint: input.meetingPoint,
    capacity: Long.fromNumber(input.capacity),
    confirmedSeats: Long.ZERO,
    status: 'Draft',
    bookingOpensAt,
    bookingClosesAt,
    cancellationCutoffHours: Long.fromNumber(input.cancellationCutoffHours),
    cancellationReason: null,
    publishedAt: null,
    cancelledAt: null,
    createdAt: now,
    updatedAt: now,
  };
}

export function priceDocuments(departureId: ObjectId, prices: PriceMap, now: Date): Document[] {
  return participantTypes.map((participantType) => ({
    departureId,
    participantType,
    amount: { amount: Long.fromNumber(prices[participantType]), currency: 'BDT' },
    activeFrom: null,
    activeTo: null,
    createdAt: now,
    updatedAt: now,
  }));
}

function translateMongoError(error: unknown): never {
  if (error instanceof MongoServerError && error.code === 11000) {
    throw new ApiError('CONFLICT', 'A departure already exists for this package and start date.');
  }
  throw error;
}

export async function listAdminDepartures(
  db: Db,
  filters: {
    packageId?: string;
    status?: DepartureStatus;
    from?: string;
    to?: string;
    page: number;
    pageSize: number;
  },
  now = new Date(),
): Promise<DepartureListResult> {
  const query: Document = {};
  if (filters.packageId) query.packageId = objectId(filters.packageId, 'Package');
  if (filters.status) query.status = filters.status;
  if (filters.from || filters.to) {
    query.startDate = {
      ...(filters.from ? { $gte: new Date(filters.from) } : {}),
      ...(filters.to ? { $lte: new Date(filters.to) } : {}),
    };
  }
  const collection = db.collection(COLLECTIONS.departures);
  const total = await collection.countDocuments(query);
  const documents = await collection
    .find(query)
    .sort({ startDate: 1, _id: 1 })
    .skip((filters.page - 1) * filters.pageSize)
    .limit(filters.pageSize)
    .toArray();
  const ids = documents.map((document) => document._id as ObjectId);
  if (!ids.length) {
    return { departures: [], page: filters.page, pageSize: filters.pageSize, total, totalPages: Math.ceil(total / filters.pageSize) };
  }
  const [tiers, holdGroups] = await Promise.all([
    db.collection(COLLECTIONS.priceTiers).find({ departureId: { $in: ids } }).toArray(),
    db.collection(COLLECTIONS.seatHolds)
      .aggregate([
        { $match: { departureId: { $in: ids }, status: 'Active', expiresAt: { $gt: now } } },
        { $group: { _id: '$departureId', seats: { $sum: '$seatCount' } } },
      ])
      .toArray(),
  ]);
  const tiersByDeparture = new Map<string, Document[]>();
  for (const tier of tiers) {
    const key = (tier.departureId as ObjectId).toHexString();
    tiersByDeparture.set(key, [...(tiersByDeparture.get(key) ?? []), tier]);
  }
  const heldByDeparture = new Map(
    holdGroups.map((group) => [(group._id as ObjectId).toHexString(), exactInteger(group.seats, 'held seat count')]),
  );
  return {
    departures: documents.map((document) => {
      const key = (document._id as ObjectId).toHexString();
      return toDto(document, priceMap(tiersByDeparture.get(key) ?? []), heldByDeparture.get(key) ?? 0, now);
    }),
    page: filters.page,
    pageSize: filters.pageSize,
    total,
    totalPages: Math.ceil(total / filters.pageSize),
  };
}

export async function getAdminDeparture(
  db: Db,
  id: string,
  now = new Date(),
  session?: ClientSession,
): Promise<DepartureDto> {
  const _id = objectId(id, 'Departure');
  const document = await db.collection(COLLECTIONS.departures).findOne({ _id }, { session });
  if (!document) throw new ApiError('NOT_FOUND', 'Departure not found.');
  const [prices, heldSeats] = await Promise.all([
    readPriceMap(db, _id, session),
    activeHeldSeats(db, _id, now, session),
  ]);
  return toDto(document, prices, heldSeats, now);
}

export async function createDeparture(
  db: Db,
  packageId: string,
  input: DepartureCreateInput,
  now = new Date(),
): Promise<DepartureDto> {
  const session = db.client.startSession();
  try {
    let created: DepartureDto | undefined;
    await session.withTransaction(async () => {
      const packageObjectId = objectId(packageId, 'Package');
      const packageDocument = await db.collection(COLLECTIONS.packages).findOne(
        { _id: packageObjectId },
        { projection: { status: 1, durationDays: 1 }, session },
      );
      if (!packageDocument) throw new ApiError('NOT_FOUND', 'Package not found.');
      if (packageDocument.status === 'Archived') {
        throw new ApiError('CONFLICT', 'Archived packages cannot receive new departures.');
      }
      assertDepartureMatchesDuration(
        input.startDate,
        input.endDate,
        exactInteger(packageDocument.durationDays, 'package duration'),
      );
      const document = departureDocument(packageObjectId, input, now);
      await db.collection(COLLECTIONS.departures).insertOne(document, { session });
      const tiers = priceDocuments(document._id as ObjectId, input.prices, now);
      await db.collection(COLLECTIONS.priceTiers).insertMany(tiers, { session });
      created = toDto(document, input.prices, 0, now);
    });
    if (!created) throw new ApiError('SERVICE_ERROR', 'Departure creation did not complete.');
    return created;
  } catch (error) {
    return translateMongoError(error);
  } finally {
    await session.endSession();
  }
}

export async function updateDeparture(
  db: Db,
  id: string,
  input: DepartureUpdateInput,
  now = new Date(),
): Promise<DepartureDto> {
  const session = db.client.startSession();
  try {
    let updated: DepartureDto | undefined;
    await session.withTransaction(async () => {
      const _id = objectId(id, 'Departure');
      const collection = db.collection(COLLECTIONS.departures);
      const current = await collection.findOne({ _id }, { session });
      if (!current) throw new ApiError('NOT_FOUND', 'Departure not found.');
      assertEditable(current.status as DepartureStatus);
      const startDate = input.startDate ? new Date(input.startDate) : (current.startDate as Date);
      const endDate = input.endDate ? new Date(input.endDate) : (current.endDate as Date);
      const bookingOpensAt = input.bookingOpensAt !== undefined ? date(input.bookingOpensAt) : (current.bookingOpensAt as Date | null);
      const bookingClosesAt = input.bookingClosesAt !== undefined ? date(input.bookingClosesAt) : (current.bookingClosesAt as Date | null);
      validateDepartureWindow({ startDate, endDate, bookingOpensAt, bookingClosesAt });
      if (input.startDate !== undefined || input.endDate !== undefined) {
        const packageDocument = await db.collection(COLLECTIONS.packages).findOne(
          { _id: current.packageId as ObjectId },
          { projection: { durationDays: 1 }, session },
        );
        if (!packageDocument) throw new ApiError('NOT_FOUND', 'Package not found.');
        assertDepartureMatchesDuration(
          startDate.toISOString(),
          endDate.toISOString(),
          exactInteger(packageDocument.durationDays, 'package duration'),
        );
      }
      const heldSeats = await activeHeldSeats(db, _id, now, session);
      const confirmedSeats = exactInteger(current.confirmedSeats, 'confirmed seat count');
      const capacity = input.capacity ?? exactInteger(current.capacity, 'capacity');
      assertCapacityAvailable(capacity, confirmedSeats, heldSeats);
      const set: Document = { updatedAt: now };
      if (input.startDate !== undefined) set.startDate = startDate;
      if (input.endDate !== undefined) set.endDate = endDate;
      if (input.meetingPoint !== undefined) set.meetingPoint = input.meetingPoint;
      if (input.capacity !== undefined) set.capacity = Long.fromNumber(input.capacity);
      if (input.bookingOpensAt !== undefined) set.bookingOpensAt = bookingOpensAt;
      if (input.bookingClosesAt !== undefined) set.bookingClosesAt = bookingClosesAt;
      if (input.cancellationCutoffHours !== undefined) {
        set.cancellationCutoffHours = Long.fromNumber(input.cancellationCutoffHours);
      }
      await collection.updateOne({ _id }, { $set: set }, { session });
      const prices = await readPriceMap(db, _id, session);
      if (input.prices) {
        await db.collection(COLLECTIONS.priceTiers).bulkWrite(
          Object.entries(input.prices).map(([participantType, amount]) => ({
            updateOne: {
              filter: { departureId: _id, participantType },
              update: { $set: { amount: { amount: Long.fromNumber(amount), currency: 'BDT' }, updatedAt: now } },
            },
          })),
          { ordered: true, session },
        );
        Object.assign(prices, input.prices);
      }
      updated = toDto({ ...current, ...set }, prices, heldSeats, now);
    });
    if (!updated) throw new ApiError('SERVICE_ERROR', 'Departure update did not complete.');
    return updated;
  } catch (error) {
    return translateMongoError(error);
  } finally {
    await session.endSession();
  }
}

export async function publishDeparture(db: Db, id: string, now = new Date()): Promise<DepartureDto> {
  const _id = objectId(id, 'Departure');
  const collection = db.collection(COLLECTIONS.departures);
  const document = await collection.findOne({ _id });
  if (!document) throw new ApiError('NOT_FOUND', 'Departure not found.');
  if (document.status !== 'Draft') throw new ApiError('CONFLICT', 'Only draft departures can be published.');
  if ((document.startDate as Date) <= now) {
    throw new ApiError('VALIDATION_ERROR', 'Departure start date must be in the future before publishing.', {
      startDate: 'Choose a future departure date.',
    });
  }
  await readPriceMap(db, _id);
  const heldSeats = await activeHeldSeats(db, _id, now);
  assertCapacityAvailable(
    exactInteger(document.capacity, 'capacity'),
    exactInteger(document.confirmedSeats, 'confirmed seat count'),
    heldSeats,
  );
  await collection.updateOne(
    { _id, status: 'Draft' },
    { $set: { status: 'Published', publishedAt: now, updatedAt: now } },
  );
  return getAdminDeparture(db, id, now);
}

export async function cancelDeparture(
  db: Db,
  id: string,
  reason: string,
  now = new Date(),
): Promise<DepartureDto> {
  const session = db.client.startSession();
  try {
    let cancelled: DepartureDto | undefined;
    await session.withTransaction(async () => {
      const _id = objectId(id, 'Departure');
      const collection = db.collection(COLLECTIONS.departures);
      const document = await collection.findOne({ _id }, { session });
      if (!document) throw new ApiError('NOT_FOUND', 'Departure not found.');
      if (document.status !== 'Published' && document.status !== 'Scheduled') {
        throw new ApiError('CONFLICT', 'Only published or scheduled departures can be cancelled.');
      }
      await collection.updateOne(
        { _id, status: { $in: ['Published', 'Scheduled'] } },
        { $set: { status: 'Cancelled', cancellationReason: reason, cancelledAt: now, updatedAt: now } },
        { session },
      );
      await db.collection(COLLECTIONS.seatHolds).updateMany(
        { departureId: _id, status: 'Active', expiresAt: { $gt: now } },
        { $set: { status: 'Released', releasedAt: now, updatedAt: now } },
        { session },
      );
      const prices = await readPriceMap(db, _id, session);
      cancelled = toDto(
        { ...document, status: 'Cancelled', cancellationReason: reason, cancelledAt: now, updatedAt: now },
        prices,
        0,
        now,
      );
    });
    if (!cancelled) throw new ApiError('SERVICE_ERROR', 'Departure cancellation did not complete.');
    return cancelled;
  } finally {
    await session.endSession();
  }
}
