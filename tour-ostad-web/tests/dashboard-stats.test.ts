import assert from 'node:assert/strict';
import test from 'node:test';
import { Decimal128, Long, ObjectId, type Document } from 'mongodb';
import { getDashboardStats } from '../lib/dashboard/dashboard-repository';
import { dashboardQuerySchema } from '../lib/dashboard/dashboard-validation';
import { COLLECTIONS as C } from '../lib/db/collection-names';
import { buildOpenApiSpec } from '../lib/server/openapi';

function cursor(rows: Document[]) {
  let selected = rows.slice();
  const value = {
    sort: (specification: Document) => {
      const [field, direction] = Object.entries(specification)[0] as [string, number];
      selected.sort((left, right) => {
        const a = left[field] instanceof Date ? left[field].getTime() : left[field];
        const b = right[field] instanceof Date ? right[field].getTime() : right[field];
        return (a < b ? -1 : a > b ? 1 : 0) * direction;
      });
      return value;
    },
    limit: (amount: number) => {
      selected = selected.slice(0, amount);
      return value;
    },
    toArray: async () => selected,
  };
  return value;
}

function fakeDatabase(empty = false) {
  const aggregatePipelines: Record<string, Document[][]> = {};
  const countFilters: Record<string, Document[]> = {};
  const departureId = new ObjectId('000000000000000000000405');
  const bookingRows = empty ? [] : [
    { _id: '2026-07', count: Long.fromNumber(1) },
    { _id: '2026-08', count: Long.fromNumber(1) },
    { _id: '2026-10', count: Long.fromNumber(2) },
    { _id: '2026-11', count: Long.fromNumber(3) },
    { _id: '2026-12', count: Long.fromNumber(1) },
  ];
  const paymentRows = empty ? [] : [
    { _id: '2026-07', amount: Long.fromNumber(100) },
    { _id: '2026-10', amount: Long.fromNumber(1000) },
    { _id: '2026-11', amount: Decimal128.fromString('2000') },
    { _id: '2026-12', amount: Long.fromNumber(500) },
  ];
  const refundRows = empty ? [] : [
    { _id: '2026-07', amount: Long.fromNumber(20) },
    { _id: '2026-11', amount: Long.fromNumber(300) },
  ];
  const departureRows = empty ? [] : [{
    _id: departureId,
    startDate: new Date('2026-12-18T02:00:00.000Z'),
    endDate: new Date('2026-12-20T12:00:00.000Z'),
    capacity: Long.fromNumber(20),
    confirmedSeats: Long.fromNumber(14),
    status: 'Scheduled',
    pkg: { title: 'Sajek Escape', slug: 'sajek-escape' },
    media: [{ secureUrl: 'https://cdn.example.com/sajek.jpg' }],
  }];
  const incidents = empty ? [] : [{
    _id: new ObjectId('000000000000000000000705'),
    category: 'Medical',
    description: 'Guest needs assistance.',
    severity: 'High',
    status: 'Open',
    createdAt: new Date('2026-12-14T08:00:00.000Z'),
  }];
  const tasks = empty ? [] : [{
    _id: new ObjectId('000000000000000000000805'),
    title: 'Confirm transport',
    blockedReason: 'Vendor response pending',
    priority: 'Critical',
    status: 'Blocked',
    dueAt: new Date('2026-12-16T08:00:00.000Z'),
  }];

  const counts: Record<string, number> = empty ? {} : {
    [C.departures]: 3,
    [C.payments]: 4,
    [C.cancellationRequests]: 2,
    [C.incidents]: 2,
    [C.tasks]: 1,
    [C.packages]: 5,
  };

  const db = {
    collection: (name: string) => ({
      aggregate: (pipeline: Document[]) => {
        (aggregatePipelines[name] ??= []).push(pipeline);
        const rows = name === C.bookings
          ? bookingRows
          : name === C.payments
            ? paymentRows
            : name === C.refunds
              ? refundRows
              : name === C.departures
                ? departureRows
                : [];
        return { toArray: async () => rows };
      },
      countDocuments: async (filter: Document) => {
        (countFilters[name] ??= []).push(filter);
        return counts[name] ?? 0;
      },
      find: () => cursor(name === C.incidents ? incidents : name === C.tasks ? tasks : []),
    }),
  };

  return { db, aggregatePipelines, countFilters, departureId };
}

test('validates the frontend reporting periods and defaults to three months', () => {
  assert.deepEqual(dashboardQuerySchema.parse({}), { months: 3 });
  assert.deepEqual(dashboardQuerySchema.parse({ months: '12' }), { months: 12 });
  assert.equal(dashboardQuerySchema.safeParse({ months: '2' }).success, false);
  assert.equal(dashboardQuerySchema.safeParse({ months: '3', extra: 'unsafe' }).success, false);
});

test('dashboard numbers follow report definitions and preserve frontend fields', async () => {
  const fake = fakeDatabase();
  const now = new Date('2026-12-15T06:00:00.000Z');
  const result = await getDashboardStats(fake.db as never, { months: 3 }, now);

  assert.equal(result.updatedAt, now.toISOString());
  assert.deepEqual(result.series, [
    { label: '2026-10', count: 2 },
    { label: '2026-11', count: 3 },
    { label: '2026-12', count: 1 },
  ]);
  assert.deepEqual(result.revenueSeries, [
    { label: '2026-10', verifiedReceipts: 1000, processedRefunds: 0, netRevenue: 1000 },
    { label: '2026-11', verifiedReceipts: 2000, processedRefunds: 300, netRevenue: 1700 },
    { label: '2026-12', verifiedReceipts: 500, processedRefunds: 0, netRevenue: 500 },
  ]);
  assert.equal(result.bookings, 6);
  assert.equal(result.revenue, 3200);
  assert.deepEqual(result.kpis, {
    bookings: 6,
    verifiedReceipts: 3500,
    processedRefunds: 300,
    netRevenue: 3200,
    paymentReviews: 4,
    cancellationRequests: 2,
    upcomingDepartures: 3,
    openIncidents: 2,
    blockedTasks: 1,
    drafts: 5,
  });
  assert.deepEqual(result.trends, { Bookings: 200, 'Revenue (BDT)': 3900 });
  assert.equal(result.departures[0]?.id, fake.departureId.toHexString());
  assert.equal(result.departures[0]?.remainingSeats, 6);
  assert.equal(result.departures[0]?.image, 'https://cdn.example.com/sajek.jpg');
  assert.equal(result.incidents[0]?.title, 'Medical');
  assert.equal(result.tasks[0]?.details, 'Vendor response pending');

  const paymentMatch = fake.aggregatePipelines[C.payments][0]?.[0]?.$match;
  const refundMatch = fake.aggregatePipelines[C.refunds][0]?.[0]?.$match;
  assert.equal(paymentMatch.status, 'Verified');
  assert.equal(paymentMatch['amount.currency'], 'BDT');
  assert.equal(refundMatch.status, 'Processed');
  assert.equal(refundMatch['amount.currency'], 'BDT');
  assert.deepEqual(fake.countFilters[C.payments], [{ status: 'PendingVerification' }]);
  assert.deepEqual(fake.countFilters[C.cancellationRequests], [{ status: 'Pending' }]);

  const upcoming = fake.countFilters[C.departures][0];
  assert.equal(upcoming.startDate.$gte.toISOString(), now.toISOString());
  assert.equal(upcoming.startDate.$lt.toISOString(), '2026-12-22T06:00:00.000Z');
  assert.deepEqual(upcoming.status.$in, ['Published', 'Scheduled']);
});

test('empty sources return chart rows with honest zero values and no fake trends', async () => {
  const fake = fakeDatabase(true);
  const result = await getDashboardStats(
    fake.db as never,
    { months: 1 },
    new Date('2026-12-15T06:00:00.000Z'),
  );

  assert.deepEqual(result.series, [{ label: '2026-12', count: 0 }]);
  assert.deepEqual(result.revenueSeries, [
    { label: '2026-12', verifiedReceipts: 0, processedRefunds: 0, netRevenue: 0 },
  ]);
  assert.equal(result.kpis.netRevenue, 0);
  assert.deepEqual(result.trends, {});
  assert.deepEqual(result.departures, []);
});

test('OpenAPI publishes the MO-26 dashboard stats contract', () => {
  const spec = buildOpenApiSpec();
  const paths = spec.paths as Record<string, Document>;
  const schemas = (spec.components as Document).schemas as Record<string, unknown>;
  assert.equal(paths['/admin/dashboard']?.get?.operationId, 'getAdminDashboardStats');
  assert.ok(schemas.DashboardStatsEnvelope);
});

test('OpenAPI publishes the live Admin booking and participant contracts', () => {
  const paths = buildOpenApiSpec().paths as Record<string, Document>;
  assert.equal(paths['/admin/bookings']?.get?.operationId, 'listAdminBookings');
  assert.equal(paths['/admin/participants']?.get?.operationId, 'listAdminParticipants');
  assert.equal(paths['/admin/participants']?.patch?.operationId, 'updateParticipantArrivalStatus');
  assert.equal(paths['/admin/custom-tours']?.get?.operationId, 'listAdminCustomTourRequests');
  assert.equal(paths['/admin/custom-tours']?.patch?.operationId, 'updateAdminCustomTourRequest');
});

test('OpenAPI documents implemented dashboard, booking, email, and public story operations', () => {
  const paths = buildOpenApiSpec().paths as Record<string, Document>;
  assert.equal(paths['/admin/dashboard']?.patch?.operationId, 'updateAdminDashboardItem');
  assert.equal(paths['/admin/bookings/{bookingId}/cancel']?.post?.operationId, 'cancelBooking');
  assert.equal(paths['/admin/settings/email']?.get?.operationId, 'getEmailSettings');
  assert.equal(paths['/admin/settings/email']?.put?.operationId, 'updateEmailSettings');
  assert.equal(paths['/admin/settings/email/deliver']?.post?.operationId, 'deliverQueuedEmails');
  assert.equal(paths['/admin/settings/email/test']?.post?.operationId, 'sendTestEmail');
  assert.equal(paths['/traveller-stories']?.get?.operationId, 'getTravellerStories');
});
