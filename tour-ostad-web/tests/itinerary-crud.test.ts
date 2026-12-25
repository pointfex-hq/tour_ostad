import assert from 'node:assert/strict';
import test from 'node:test';
import { Long, ObjectId } from 'mongodb';
import {
  createItineraryDay,
  insertItineraryCheckpoints,
  insertInitialItinerary,
  planItineraryOrder,
  updateItineraryDay,
} from '../lib/itinerary/itinerary-repository';
import {
  itineraryDayCreateSchema,
  itineraryDayUpdateSchema,
  itineraryReorderSchema,
} from '../lib/itinerary/itinerary-validation';

const packageId = new ObjectId('000000000000000000001999');
const dayId = new ObjectId('000000000000000000001998');
const validDay = {
  title: 'Arrival and orientation',
  titleBn: null,
  body: 'Meet the guide, settle in, and review the journey plan.',
  bodyBn: null,
  location: 'Bandarban town',
  mediaIds: [],
  slots: [
    { time: '08:30', window: 'Morning', activity: 'Start with breakfast and a guided trail walk.' },
  ],
};

test('validates itinerary content and rejects client-controlled or duplicate order', () => {
  assert.equal(itineraryDayCreateSchema.parse(validDay).title, validDay.title);
  assert.deepEqual(itineraryDayCreateSchema.parse({ ...validDay, slots: undefined }).slots, []);
  assert.equal(itineraryDayCreateSchema.safeParse({ ...validDay, dayNumber: 0 }).success, false);
  assert.equal(
    itineraryDayCreateSchema.safeParse({
      ...validDay,
      body: Array.from({ length: 501 }, () => 'event').join(' '),
    }).success,
    false,
  );
  assert.equal(
    itineraryDayCreateSchema.safeParse({
      ...validDay,
      body: Array.from({ length: 500 }, () => 'event').join(' '),
    }).success,
    true,
  );
  assert.equal(
    itineraryDayCreateSchema.safeParse({
      ...validDay,
      slots: [{ time: '25:00', window: 'Night', activity: 'Dinner and rest.' }],
    }).success,
    false,
  );
  assert.equal(
    itineraryDayCreateSchema.safeParse({
      ...validDay,
      slots: [{ time: '21:00', window: 'Night', activity: 'Dinner and rest.' }],
    }).success,
    true,
  );
  assert.equal(itineraryDayUpdateSchema.safeParse({}).success, false);
  assert.equal(itineraryDayUpdateSchema.safeParse({ title: 'Changed title', dayNumber: 2 }).success, false);
  assert.equal(
    itineraryReorderSchema.safeParse({ orderedDayIds: [dayId.toHexString(), dayId.toHexString()] }).success,
    false,
  );
});

test('plans a unique contiguous itinerary order', () => {
  const first = new ObjectId('000000000000000000001991').toHexString();
  const second = new ObjectId('000000000000000000001992').toHexString();
  assert.deepEqual(planItineraryOrder([first, second], [second, first]), [
    { id: second, dayNumber: 1 },
    { id: first, dayNumber: 2 },
  ]);
  assert.throws(() => planItineraryOrder([first, second], [first]), /include every itinerary day/);
});

test('appends an itinerary day with exact BSON ordering', async () => {
  let stored: Record<string, unknown> | null = null;
  const fakeDb = {
    collection: (name: string) => {
      if (name === 'packages') {
        return {
          findOne: async () => ({ _id: packageId, status: 'Draft', durationDays: Long.fromNumber(3) }),
        };
      }
      return {
        countDocuments: async () => 0,
        insertOne: async (document: Record<string, unknown>) => {
          stored = { ...document, _id: dayId };
          return { insertedId: dayId };
        },
      };
    },
  };
  const created = await createItineraryDay(
    fakeDb as never,
    packageId.toHexString(),
    validDay,
    new Date('2026-12-14T08:00:00.000Z'),
  );
  assert.equal(created.dayNumber, 1);
  assert.ok((stored as unknown as { dayNumber: unknown }).dayNumber instanceof Long);
});

test('stores initial itinerary days in order within the package transaction', async () => {
  let inserted: Array<Record<string, unknown>> = [];
  const fakeDb = {
    collection: () => ({
      insertMany: async (documents: Array<Record<string, unknown>>, options: { session: unknown }) => {
        inserted = documents;
        assert.ok(options.session);
        return { insertedCount: documents.length };
      },
    }),
  };
  await insertInitialItinerary(
    fakeDb as never,
    packageId,
    [validDay, { ...validDay, title: 'Day two activities' }],
    new Date('2026-12-14T08:00:00.000Z'),
    {} as never,
  );
  assert.equal(inserted.length, 2);
  assert.ok(inserted[0].dayNumber instanceof Long);
  assert.equal((inserted[0].dayNumber as Long).toNumber(), 1);
  assert.equal((inserted[1].dayNumber as Long).toNumber(), 2);
  assert.deepEqual(inserted[0].slots, validDay.slots);
});

test('creates departure checkpoints from each saved timed itinerary slot', async () => {
  let inserted: Array<Record<string, unknown>> = [];
  const session = {};
  const fakeDb = {
    collection: () => ({
      insertMany: async (documents: Array<Record<string, unknown>>, options: { session: unknown }) => {
        inserted = documents;
        assert.equal(options.session, session);
        return { insertedCount: documents.length };
      },
    }),
  };
  await insertItineraryCheckpoints(fakeDb as never, {
    packageId,
    departureId: new ObjectId('000000000000000000001997'),
    actorId: new ObjectId('000000000000000000001996'),
    meetingPoint: 'Dhanmondi, Dhaka',
    days: [
      validDay,
      {
        ...validDay,
        title: 'Day two activities',
        location: null,
        slots: [
          { time: '20:00', window: 'Evening', activity: 'Dinner and a local cultural show.' },
        ],
      },
    ],
    now: new Date('2026-12-14T08:00:00.000Z'),
    session: session as never,
  });

  assert.equal(inserted.length, 2);
  assert.ok(inserted[0].dayNumber instanceof Long);
  assert.equal((inserted[0].dayNumber as Long).toNumber(), 1);
  assert.equal(inserted[0].title, 'Morning');
  assert.equal(inserted[0].description, validDay.slots[0]?.activity);
  assert.equal(inserted[0].location, validDay.location);
  assert.equal(inserted[0].scheduledTime, '08:30');
  assert.equal((inserted[1].dayNumber as Long).toNumber(), 2);
  assert.equal(inserted[1].location, 'Dhanmondi, Dhaka');
});

test('blocks itinerary mutation after the package leaves Draft', async () => {
  const fakeDb = {
    collection: () => ({
      findOne: async () => ({ _id: packageId, status: 'Published', durationDays: Long.fromNumber(3) }),
    }),
  };
  await assert.rejects(
    updateItineraryDay(fakeDb as never, packageId.toHexString(), dayId.toHexString(), {
      title: 'A changed title',
    }),
    /Only draft package itineraries can be changed/,
  );
});

test('requires a newly supplied day number to match the next contiguous position', async () => {
  const fakeDb = {
    collection: (name: string) => {
      if (name === 'packages') {
        return {
          findOne: async () => ({ _id: packageId, status: 'Draft', durationDays: Long.fromNumber(3) }),
        };
      }
      return { countDocuments: async () => 0 };
    },
  };
  await assert.rejects(
    createItineraryDay(fakeDb as never, packageId.toHexString(), { ...validDay, dayNumber: 2 }),
    /appended in contiguous order/,
  );
});
