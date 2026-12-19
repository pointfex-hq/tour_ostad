import assert from 'node:assert/strict';
import test from 'node:test';
import { Long, ObjectId, type Document } from 'mongodb';
import { COLLECTIONS as C } from '../lib/db/collection-names';
import { listAccountBookings, listAccountPayments } from '../lib/account/account-repository';

const userId = new ObjectId('000000000000000000000001');
const bookingId = new ObjectId('000000000000000000000011');
const packageId = new ObjectId('000000000000000000000021');
const departureId = new ObjectId('000000000000000000000031');
const paymentId = new ObjectId('000000000000000000000041');
const coverId = new ObjectId('000000000000000000000051');

function cursor(rows: Document[]) {
  const value = {
    sort: () => value,
    limit: () => value,
    toArray: async () => rows,
  };
  return value;
}

function database() {
  const booking = {
    _id: bookingId,
    userId,
    reference: 'TO-2026-001',
    packageId,
    departureId,
    status: 'Confirmed',
    participantCounts: {
      adult: Long.fromNumber(2),
      child: Long.fromNumber(1),
      infant: Long.fromNumber(0),
    },
    total: { amount: Long.fromNumber(23_000), currency: 'BDT' },
    contact: { name: 'Private snapshot', email: 'private@example.com', mobile: '+8801711111111' },
    createdAt: new Date('2026-12-01T08:00:00.000Z'),
  };
  const payment = {
    _id: paymentId,
    bookingId,
    tranId: 'TX-001',
    channel: 'SSLCommerz',
    method: 'bKash',
    status: 'Verified',
    amount: { amount: Long.fromNumber(23_000), currency: 'BDT' },
    createdAt: new Date('2026-12-01T08:30:00.000Z'),
  };
  return {
    collection(name: string) {
      if (name === C.bookings) {
        return {
          find: (filter: Document) => {
            assert.deepEqual(filter, { userId });
            return cursor([booking]);
          },
        };
      }
      if (name === C.packages) {
        return {
          find: (filter: Document) => {
            assert.deepEqual(filter._id.$in, [packageId]);
            return cursor([{ _id: packageId, slug: 'sajek-escape', title: 'Sajek Escape', destination: 'Sajek', durationDays: Long.fromNumber(3), coverMediaId: coverId }]);
          },
        };
      }
      if (name === C.departures) {
        return {
          find: (filter: Document) => {
            assert.deepEqual(filter._id.$in, [departureId]);
            return cursor([{ _id: departureId, startDate: new Date('2027-01-10T00:00:00.000Z'), endDate: new Date('2027-01-12T00:00:00.000Z'), meetingPoint: 'Dhaka' }]);
          },
        };
      }
      if (name === C.payments) {
        return {
          find: (filter: Document) => {
            if (filter.bookingId) assert.deepEqual(filter.bookingId.$in, [bookingId]);
            return cursor([payment]);
          },
        };
      }
      if (name === C.participants) return { find: () => cursor([]) };
      if (name === C.mediaAssets) {
        return {
          find: () => cursor([{
            _id: coverId,
            provider: 'Cloudinary',
            publicId: 'tour-ostad/sajek',
            resourceType: 'image',
          }]),
        };
      }
      throw new Error(`Unexpected collection ${name}`);
    },
  };
}

test('lists only the signed-in customer bookings as safe account records', async () => {
  const previousCloudName = process.env.CLOUDINARY_CLOUD_NAME;
  process.env.CLOUDINARY_CLOUD_NAME = 'test-cloud';
  try {
    const records = await listAccountBookings(database() as never, userId);
    assert.equal(records.length, 1);
    assert.equal(records[0]?.reference, 'TO-2026-001');
    assert.equal(records[0]?.tourSlug, 'sajek-escape');
    assert.equal(records[0]?.paymentStatus, 'Verified');
    assert.equal(records[0]?.totalBdt, 23_000);
    assert.match(records[0]?.coverImage ?? '', /test-cloud/);
    assert.equal('contact' in (records[0] ?? {}), false);
    assert.equal(records[0]?.status, 'Confirmed');
  } finally {
    if (previousCloudName === undefined) delete process.env.CLOUDINARY_CLOUD_NAME;
    else process.env.CLOUDINARY_CLOUD_NAME = previousCloudName;
  }
});

test('lists customer payments only through owned booking IDs', async () => {
  const records = await listAccountPayments(database() as never, userId);
  assert.equal(records.length, 1);
  assert.equal(records[0]?.transactionId, 'TX-001');
  assert.equal(records[0]?.bookingRef, 'TO-2026-001');
  assert.equal(records[0]?.amountBdt, 23_000);
  assert.equal('contact' in (records[0] ?? {}), false);
});
