import assert from 'node:assert/strict';
import test from 'node:test';
import { Long, ObjectId, type Document } from 'mongodb';
import { COLLECTIONS as C } from '../lib/db/collection-names';
import { listAdminHistory } from '../lib/history/admin-history-repository';
import { buildOpenApiSpec } from '../lib/server/openapi';

const departureId = new ObjectId('000000000000000000000101');
const packageId = new ObjectId('000000000000000000000102');
const bookingId = new ObjectId('000000000000000000000103');
const staffId = new ObjectId('000000000000000000000104');
const userId = new ObjectId('000000000000000000000105');
const mediaId = new ObjectId('000000000000000000000106');

function cursor(rows: Document[]) {
  const value = {
    sort: () => value,
    limit: () => value,
    toArray: async () => rows,
  };
  return value;
}

test('builds admin tour history from completed departures and verified records', async () => {
  const rows: Record<string, Document[]> = {
    [C.departures]: [{
      _id: departureId,
      packageId,
      startDate: new Date('2026-12-01T00:00:00.000Z'),
      endDate: new Date('2026-12-03T00:00:00.000Z'),
      capacity: Long.fromNumber(12),
      status: 'Completed',
    }],
    [C.packages]: [{
      _id: packageId,
      title: 'Sajek Escape',
      destination: 'Sajek',
      durationDays: Long.fromNumber(3),
      coverMediaId: mediaId,
    }],
    [C.bookings]: [{
      _id: bookingId,
      departureId,
      status: 'Completed',
      participantCounts: {
        adult: Long.fromNumber(2),
        child: Long.fromNumber(1),
        infant: Long.fromNumber(0),
      },
    }],
    [C.incidents]: [{ _id: new ObjectId(), departureId }],
    [C.staffAssignments]: [{
      _id: new ObjectId(),
      departureId,
      staffId,
      assignmentRole: 'LeadGuide',
      status: 'Completed',
    }],
    [C.itineraryDays]: [{ _id: new ObjectId(), packageId, dayNumber: Long.fromNumber(1), title: 'Hill walk' }],
    [C.payments]: [{
      _id: new ObjectId(),
      bookingId,
      status: 'Verified',
      amount: { amount: Long.fromNumber(24000) },
      tranId: 'TO-SETTLED-1',
      createdAt: new Date('2026-12-04T00:00:00.000Z'),
    }],
    [C.reviews]: [{ _id: new ObjectId(), bookingId, status: 'Approved', rating: Long.fromNumber(5) }],
    [C.staff]: [{ _id: staffId, userId }],
    [C.users]: [{ _id: userId, name: 'Rafi Ahmed' }],
    [C.mediaAssets]: [{ _id: mediaId, status: 'Approved', visibility: 'Public', imageUrl: 'https://images.example.test/sajek.jpg' }],
  };
  const db = {
    collection: (name: string) => ({
      find: () => cursor(rows[name] ?? []),
    }),
  } as never;

  const [record] = await listAdminHistory(db);
  assert.equal(record?.id, departureId.toHexString());
  assert.equal(record?.tourTitle, 'Sajek Escape');
  assert.equal(record?.travellersServed, 3);
  assert.equal(record?.revenueBdt, 24000);
  assert.equal(record?.leadGuide, 'Rafi Ahmed');
  assert.equal(record?.rating, 5);
  assert.equal(record?.incidentsCount, 1);
  assert.equal(record?.coverImage, 'https://images.example.test/sajek.jpg');
  assert.deepEqual(record?.highlights, ['Hill walk']);
  assert.equal(record?.settlementRef, 'TO-SETTLED-1');
});

test('returns no history when there are no completed or cancelled departures', async () => {
  const db = {
    collection: () => ({ find: () => cursor([]) }),
  } as never;
  assert.deepEqual(await listAdminHistory(db), []);
});

test('publishes the admin history API contract', () => {
  const paths = buildOpenApiSpec().paths as Record<string, unknown>;
  assert.ok(paths['/admin/history']);
});
