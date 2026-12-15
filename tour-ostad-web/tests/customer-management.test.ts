import assert from 'node:assert/strict';
import test from 'node:test';
import { Long, ObjectId, type Document } from 'mongodb';
import { COLLECTIONS as C } from '../lib/db/collection-names';
import {
  changeCustomerAccess,
  getCustomerDetail,
  listCustomers,
} from '../lib/customers/customer-repository';
import {
  customerAccessChangeSchema,
  customerBookingQuerySchema,
  customerListQuerySchema,
} from '../lib/customers/customer-validation';
import { buildOpenApiSpec } from '../lib/server/openapi';

function cursor(rows: Document[]) {
  let start = 0;
  let end = rows.length;
  const value = {
    sort: () => value,
    skip: (amount: number) => {
      start = amount;
      return value;
    },
    limit: (amount: number) => {
      end = start + amount;
      return value;
    },
    toArray: async () => rows.slice(start, end),
  };
  return value;
}

const roleId = new ObjectId('000000000000000000000005');
const customerId = new ObjectId('000000000000000000000105');
const bookingId = new ObjectId('000000000000000000000205');
const packageId = new ObjectId('000000000000000000000305');
const departureId = new ObjectId('000000000000000000000405');

function customer(status = 'Active') {
  return {
    _id: customerId,
    name: 'Demo Customer',
    email: 'customer@example.com',
    emailNormalized: 'customer@example.com',
    mobile: '+8801712345678',
    mobileNormalized: '+8801712345678',
    passwordHash: 'must-never-leave-the-database',
    preferredLanguage: 'bn',
    status,
    emailVerifiedAt: new Date('2026-12-01T08:00:00.000Z'),
    lastLoginAt: new Date('2026-12-14T08:00:00.000Z'),
    createdAt: new Date('2026-12-01T07:00:00.000Z'),
    updatedAt: new Date('2026-12-14T08:00:00.000Z'),
  };
}

test('validates customer filters, pagination, and access-change reasons', () => {
  assert.deepEqual(customerListQuerySchema.parse({}), { page: 1, pageSize: 25 });
  assert.equal(customerListQuerySchema.safeParse({ status: 'Unknown' }).success, false);
  assert.deepEqual(customerBookingQuerySchema.parse({}), { bookingPage: 1, bookingPageSize: 25 });
  assert.equal(customerAccessChangeSchema.safeParse({ reason: 'x' }).success, false);
  assert.equal(customerAccessChangeSchema.parse({ reason: '  suspicious activity  ' }).reason, 'suspicious activity');
});

test('lists only safe customer DTO fields with pagination metadata', async () => {
  let pipeline: Document[] = [];
  const fakeDb = {
    collection: (name: string) => {
      if (name === C.roles) return { findOne: async () => ({ _id: roleId }) };
      if (name === C.users) return {
        aggregate: (value: Document[]) => {
          pipeline = value;
          return { toArray: async () => [{ customers: [customer()], total: [{ value: 1 }] }] };
        },
      };
      throw new Error(`Unexpected collection ${name}`);
    },
  };

  const result = await listCustomers(fakeDb as never, {
    q: 'customer@example.com',
    status: 'Active',
    page: 1,
    pageSize: 25,
  });

  assert.equal(result.total, 1);
  assert.equal(result.totalPages, 1);
  assert.equal(result.customers[0]?.id, customerId.toHexString());
  assert.equal('passwordHash' in (result.customers[0] ?? {}), false);
  assert.equal('emailNormalized' in (result.customers[0] ?? {}), false);
  assert.equal(pipeline.some(stage => '$lookup' in stage), true);
  assert.equal(pipeline.some(stage => '$facet' in stage), true);
});

test('returns customer detail with paginated bookings and latest payment state', async () => {
  const booking = {
    _id: bookingId,
    reference: 'TO-2026-001',
    userId: customerId,
    packageId,
    departureId,
    status: 'Completed',
    participantCounts: { adult: Long.fromNumber(2), child: Long.fromNumber(0), infant: Long.fromNumber(0) },
    total: { amount: Long.fromNumber(18000), currency: 'BDT' },
    completedAt: new Date('2026-12-12T08:00:00.000Z'),
    createdAt: new Date('2026-12-01T08:00:00.000Z'),
    updatedAt: new Date('2026-12-12T08:00:00.000Z'),
    contact: { name: 'Private snapshot', email: 'private@example.com', mobile: '+8801999999999' },
  };
  const fakeDb = {
    collection: (name: string) => {
      if (name === C.roles) return { findOne: async () => ({ _id: roleId }) };
      if (name === C.userRoles) return { findOne: async () => ({ _id: new ObjectId() }) };
      if (name === C.users) return { findOne: async () => customer() };
      if (name === C.bookings) return {
        find: () => cursor([booking]),
        countDocuments: async () => 1,
      };
      if (name === C.payments) return {
        find: () => cursor([
          { _id: new ObjectId(), bookingId, status: 'Verified', createdAt: new Date('2026-12-02T08:00:00.000Z') },
        ]),
      };
      if (name === C.packages) return {
        find: () => cursor([{ _id: packageId, title: 'Sajek Escape', slug: 'sajek-escape' }]),
      };
      throw new Error(`Unexpected collection ${name}`);
    },
  };

  const result = await getCustomerDetail(
    fakeDb as never,
    customerId.toHexString(),
    { bookingPage: 1, bookingPageSize: 25 },
  );

  assert.equal(result.customer.status, 'Active');
  assert.equal('passwordHash' in result.customer, false);
  assert.equal(result.bookings[0]?.paymentStatus, 'Verified');
  assert.equal(result.bookings[0]?.package.title, 'Sajek Escape');
  assert.equal(result.bookings[0]?.total.amount, 18000);
  assert.deepEqual(result.bookings[0]?.participantCounts, { adult: 2, child: 0, infant: 0 });
  assert.equal('contact' in (result.bookings[0] ?? {}), false);
  assert.deepEqual(result.bookingPagination, { page: 1, pageSize: 25, total: 1, totalPages: 1 });
});

test('blocking an active customer revokes refresh sessions', async () => {
  let status = 'Active';
  let revoked = false;
  const fakeDb = {
    collection: (name: string) => {
      if (name === C.roles) return {
        findOne: async () => ({ _id: roleId }),
        distinct: async () => ['Customer'],
      };
      if (name === C.userRoles) return {
        findOne: async () => ({ _id: new ObjectId() }),
        distinct: async () => [roleId],
      };
      if (name === C.users) return {
        findOne: async () => customer(status),
        updateOne: async (filter: Document, update: Document) => {
          assert.equal(filter.status, 'Active');
          status = update.$set.status;
          return { modifiedCount: 1 };
        },
      };
      if (name === C.authTokens) return {
        updateMany: async (filter: Document) => {
          assert.equal(filter.type, 'Refresh');
          revoked = true;
          return { modifiedCount: 2 };
        },
      };
      throw new Error(`Unexpected collection ${name}`);
    },
  };

  const result = await changeCustomerAccess(
    fakeDb as never,
    customerId.toHexString(),
    'block',
    {} as never,
  );

  assert.equal(result.status, 'Blocked');
  assert.equal(revoked, true);
});

test('unblocking restores Active status without reviving old sessions', async () => {
  let status = 'Blocked';
  let tokenWrites = 0;
  const fakeDb = {
    collection: (name: string) => {
      if (name === C.roles) return {
        findOne: async () => ({ _id: roleId }),
        distinct: async () => ['Customer'],
      };
      if (name === C.userRoles) return {
        findOne: async () => ({ _id: new ObjectId() }),
        distinct: async () => [roleId],
      };
      if (name === C.users) return {
        findOne: async () => customer(status),
        updateOne: async (filter: Document, update: Document) => {
          assert.equal(filter.status, 'Blocked');
          status = update.$set.status;
          return { modifiedCount: 1 };
        },
      };
      if (name === C.authTokens) return {
        updateMany: async () => {
          tokenWrites += 1;
          return { modifiedCount: 0 };
        },
      };
      throw new Error(`Unexpected collection ${name}`);
    },
  };

  const result = await changeCustomerAccess(
    fakeDb as never,
    customerId.toHexString(),
    'unblock',
    {} as never,
  );

  assert.equal(result.status, 'Active');
  assert.equal(tokenWrites, 0);
});

test('does not let customer management disable a privileged account', async () => {
  const fakeDb = {
    collection: (name: string) => {
      if (name === C.roles) return {
        findOne: async () => ({ _id: roleId }),
        distinct: async () => ['Customer', 'Admin'],
      };
      if (name === C.userRoles) return {
        findOne: async () => ({ _id: new ObjectId() }),
        distinct: async () => [roleId, new ObjectId()],
      };
      if (name === C.users) return { findOne: async () => customer() };
      throw new Error(`Unexpected collection ${name}`);
    },
  };

  await assert.rejects(
    changeCustomerAccess(fakeDb as never, customerId.toHexString(), 'block', {} as never),
    { status: 403 },
  );
});

test('publishes every MO-29 route in the OpenAPI contract', () => {
  const paths = buildOpenApiSpec().paths as Record<string, unknown>;
  assert.ok(paths['/admin/customers']);
  assert.ok(paths['/admin/customers/{customerId}']);
  assert.ok(paths['/admin/customers/{customerId}/block']);
  assert.ok(paths['/admin/customers/{customerId}/unblock']);
});
