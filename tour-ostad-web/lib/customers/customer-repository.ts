import {
  Decimal128,
  Long,
  ObjectId,
  type ClientSession,
  type Db,
  type Document,
} from 'mongodb';
import { COLLECTIONS as C } from '../db/collection-names';
import { ApiError } from '../server/api-envelope';
import type { CustomerBookingQuery, CustomerListQuery } from './customer-validation';

type CustomerStatus = 'Unverified' | 'Active' | 'Blocked' | 'Disabled';

function iso(value: unknown): string | null {
  return value instanceof Date ? value.toISOString() : null;
}

function exact(value: unknown): number {
  if (value instanceof Long) return value.toNumber();
  if (value instanceof Decimal128) return Number(value.toString());
  if (typeof value === 'number' && Number.isSafeInteger(value)) return value;
  return 0;
}

function money(value: unknown) {
  const source = value as { amount?: unknown; currency?: unknown } | null;
  return {
    amount: exact(source?.amount),
    currency: source?.currency === 'BDT' ? 'BDT' as const : 'BDT' as const,
  };
}

function customerDto(document: Document) {
  return {
    id: document._id.toHexString(),
    name: document.name,
    email: document.email,
    mobile: document.mobile,
    preferredLanguage: document.preferredLanguage,
    status: document.status as CustomerStatus,
    emailVerifiedAt: iso(document.emailVerifiedAt),
    lastLoginAt: iso(document.lastLoginAt),
    createdAt: iso(document.createdAt),
    updatedAt: iso(document.updatedAt),
  };
}

function escapedSearch(value: string): RegExp {
  return new RegExp(value.replace(/[.*+?^${}()|[\]\\]/g, '\\$&'), 'i');
}

async function customerRoleId(db: Db, session?: ClientSession): Promise<ObjectId | null> {
  const role = await db.collection(C.roles).findOne(
    { name: 'Customer' },
    { projection: { _id: 1 }, session },
  );
  return role?._id ?? null;
}

export async function listCustomers(db: Db, query: CustomerListQuery) {
  const roleId = await customerRoleId(db);
  if (!roleId) {
    return { customers: [], page: query.page, pageSize: query.pageSize, total: 0, totalPages: 0 };
  }

  const match: Document = {};
  if (query.status) match.status = query.status;
  if (query.q) {
    const search = escapedSearch(query.q);
    match.$or = [
      { name: search },
      { emailNormalized: search },
      { mobileNormalized: search },
    ];
  }

  const [result] = await db.collection(C.users).aggregate([
    { $match: match },
    {
      $lookup: {
        from: C.userRoles,
        localField: '_id',
        foreignField: 'userId',
        as: 'roleAssignments',
      },
    },
    { $match: { 'roleAssignments.roleId': roleId } },
    {
      $facet: {
        customers: [
          { $sort: { createdAt: -1, _id: -1 } },
          { $skip: (query.page - 1) * query.pageSize },
          { $limit: query.pageSize },
          {
            $project: {
              name: 1,
              email: 1,
              mobile: 1,
              preferredLanguage: 1,
              status: 1,
              emailVerifiedAt: 1,
              lastLoginAt: 1,
              createdAt: 1,
              updatedAt: 1,
            },
          },
        ],
        total: [{ $count: 'value' }],
      },
    },
  ]).toArray();

  const total = result?.total?.[0]?.value ?? 0;
  return {
    customers: (result?.customers ?? []).map(customerDto),
    page: query.page,
    pageSize: query.pageSize,
    total,
    totalPages: total ? Math.ceil(total / query.pageSize) : 0,
  };
}

async function requireCustomer(db: Db, customerId: string, session?: ClientSession) {
  if (!ObjectId.isValid(customerId)) throw new ApiError('NOT_FOUND', 'Customer not found.');
  const _id = new ObjectId(customerId);
  const roleId = await customerRoleId(db, session);
  if (!roleId) throw new ApiError('NOT_FOUND', 'Customer not found.');
  const [user, assignment] = await Promise.all([
    db.collection(C.users).findOne(
      { _id },
      {
        projection: {
          name: 1,
          email: 1,
          mobile: 1,
          preferredLanguage: 1,
          status: 1,
          emailVerifiedAt: 1,
          lastLoginAt: 1,
          createdAt: 1,
          updatedAt: 1,
        },
        session,
      },
    ),
    db.collection(C.userRoles).findOne({ userId: _id, roleId }, { projection: { _id: 1 }, session }),
  ]);
  if (!user || !assignment) throw new ApiError('NOT_FOUND', 'Customer not found.');
  return user;
}

export async function getCustomerDetail(db: Db, customerId: string, query: CustomerBookingQuery) {
  const customer = await requireCustomer(db, customerId);
  const userId = customer._id as ObjectId;
  const skip = (query.bookingPage - 1) * query.bookingPageSize;
  const [bookings, total] = await Promise.all([
    db.collection(C.bookings).find(
      { userId },
      {
        projection: {
          reference: 1,
          packageId: 1,
          departureId: 1,
          status: 1,
          participantCounts: 1,
          total: 1,
          confirmedAt: 1,
          rejectedAt: 1,
          cancelledAt: 1,
          completedAt: 1,
          createdAt: 1,
          updatedAt: 1,
        },
      },
    ).sort({ createdAt: -1, _id: -1 }).skip(skip).limit(query.bookingPageSize).toArray(),
    db.collection(C.bookings).countDocuments({ userId }),
  ]);

  const bookingIds = bookings.map(booking => booking._id as ObjectId);
  const packageIds = [...new Map(bookings.map(booking => {
    const id = booking.packageId as ObjectId;
    return [id.toHexString(), id] as const;
  })).values()];
  const [payments, packages] = await Promise.all([
    bookingIds.length
      ? db.collection(C.payments).find(
        { bookingId: { $in: bookingIds } },
        { projection: { bookingId: 1, status: 1, createdAt: 1 } },
      ).sort({ createdAt: -1, _id: -1 }).toArray()
      : [],
    packageIds.length
      ? db.collection(C.packages).find(
        { _id: { $in: packageIds } },
        { projection: { title: 1, slug: 1 } },
      ).toArray()
      : [],
  ]);

  const latestPayment = new Map<string, string>();
  for (const payment of payments) {
    const key = (payment.bookingId as ObjectId).toHexString();
    if (!latestPayment.has(key)) latestPayment.set(key, payment.status);
  }
  const packageMap = new Map(packages.map(pkg => [pkg._id.toHexString(), pkg]));

  return {
    customer: customerDto(customer),
    bookings: bookings.map(booking => {
      const pkg = packageMap.get((booking.packageId as ObjectId).toHexString());
      return {
        id: booking._id.toHexString(),
        reference: booking.reference,
        package: {
          id: booking.packageId.toHexString(),
          title: pkg?.title ?? null,
          slug: pkg?.slug ?? null,
        },
        departureId: booking.departureId.toHexString(),
        status: booking.status,
        paymentStatus: latestPayment.get(booking._id.toHexString()) ?? null,
        participantCounts: {
          adult: exact(booking.participantCounts?.adult),
          child: exact(booking.participantCounts?.child),
          infant: exact(booking.participantCounts?.infant),
        },
        total: money(booking.total),
        confirmedAt: iso(booking.confirmedAt),
        rejectedAt: iso(booking.rejectedAt),
        cancelledAt: iso(booking.cancelledAt),
        completedAt: iso(booking.completedAt),
        createdAt: iso(booking.createdAt),
        updatedAt: iso(booking.updatedAt),
      };
    }),
    bookingPagination: {
      page: query.bookingPage,
      pageSize: query.bookingPageSize,
      total,
      totalPages: total ? Math.ceil(total / query.bookingPageSize) : 0,
    },
  };
}

export async function changeCustomerAccess(
  db: Db,
  customerId: string,
  action: 'block' | 'unblock',
  session: ClientSession,
) {
  const customer = await requireCustomer(db, customerId, session);
  const userId = customer._id as ObjectId;
  const roleIds = await db.collection(C.userRoles).distinct('roleId', { userId }, { session });
  const roleNames = await db.collection(C.roles).distinct('name', { _id: { $in: roleIds } }, { session });
  if (roleNames.some(name => name !== 'Customer')) {
    throw new ApiError('FORBIDDEN', 'Privileged accounts cannot be changed through customer management.');
  }

  const currentStatus = action === 'block' ? 'Active' : 'Blocked';
  const nextStatus = action === 'block' ? 'Blocked' : 'Active';
  if (customer.status !== currentStatus) {
    throw new ApiError(
      'CONFLICT',
      action === 'block' ? 'Only active customers can be blocked.' : 'Only blocked customers can be unblocked.',
    );
  }

  const now = new Date();
  const updated = await db.collection(C.users).updateOne(
    { _id: userId, status: currentStatus },
    { $set: { status: nextStatus, updatedAt: now } },
    { session },
  );
  if (!updated.modifiedCount) throw new ApiError('CONFLICT', 'Customer status changed concurrently.');
  if (action === 'block') {
    await db.collection(C.authTokens).updateMany(
      { userId, type: 'Refresh', revokedAt: null },
      { $set: { revokedAt: now } },
      { session },
    );
  }

  return customerDto({ ...customer, status: nextStatus, updatedAt: now });
}
