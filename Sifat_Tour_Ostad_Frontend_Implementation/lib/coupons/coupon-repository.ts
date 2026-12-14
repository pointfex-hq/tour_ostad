import { createHash } from 'node:crypto';
import {
  Decimal128,
  Long,
  MongoServerError,
  ObjectId,
  type ClientSession,
  type Db,
  type Document,
} from 'mongodb';
import { COLLECTIONS } from '../db/collection-names';
import { ApiError } from '../server/api-envelope';
import { evaluateCoupon, validateCouponPolicy, type CouponPolicy } from './coupon-policy';
import type {
  CouponApplyInput,
  CouponCreateInput,
  CouponListQuery,
  CouponUpdateInput,
} from './coupon-validation';

function exact(value: unknown): number {
  if (value instanceof Long) return value.toNumber();
  if (value instanceof Decimal128) return Number(value.toString());
  if (typeof value === 'number' && Number.isFinite(value)) return value;
  throw new ApiError('SERVICE_ERROR', 'Stored coupon amount is invalid.');
}

function money(amount: number) {
  return { amount: Long.fromNumber(amount), currency: 'BDT' };
}

function id(value: string, resource: 'Coupon' | 'Booking' = 'Coupon'): ObjectId {
  if (!ObjectId.isValid(value)) throw new ApiError('NOT_FOUND', `${resource} not found.`);
  return new ObjectId(value);
}

function optionalMoney(value: unknown): number | null {
  if (value === null || value === undefined) return null;
  return exact((value as Document).amount);
}

function couponPolicy(document: Document): CouponPolicy {
  return {
    status: document.status as string,
    discountType: document.discountType as CouponPolicy['discountType'],
    discountValue: exact(document.discountValue),
    minimumBookingAmount: exact((document.minimumBookingAmount as Document).amount),
    maximumDiscount: optionalMoney(document.maximumDiscount),
    validFrom: document.validFrom as Date,
    validUntil: document.validUntil as Date,
    packageIds: ((document.packageIds as ObjectId[]) ?? []).map((value) => value.toHexString()),
  };
}

function couponDto(document: Document, now = new Date()) {
  const policy = couponPolicy(document);
  const effectiveStatus = document.status === 'Active' && policy.validUntil < now ? 'Expired' : document.status;
  return {
    id: (document._id as ObjectId).toHexString(),
    code: document.code as string,
    status: effectiveStatus as 'Draft' | 'Active' | 'Disabled' | 'Expired',
    discountType: policy.discountType,
    discountValue: policy.discountValue,
    minimumBookingAmount: policy.minimumBookingAmount,
    maximumDiscount: policy.maximumDiscount,
    usageLimit: document.usageLimit === null ? null : exact(document.usageLimit),
    perCustomerLimit: exact(document.perCustomerLimit),
    redeemedCount: document.redeemedCount === undefined ? 0 : exact(document.redeemedCount),
    validFrom: policy.validFrom.toISOString(),
    validUntil: policy.validUntil.toISOString(),
    packageIds: policy.packageIds,
    createdAt: (document.createdAt as Date).toISOString(),
    updatedAt: (document.updatedAt as Date).toISOString(),
  };
}

function escapeRegex(value: string): string {
  return value.replace(/[.*+?^${}()|[\]\\]/g, '\\$&');
}

async function assertPackagesExist(db: Db, packageIds: string[], session?: ClientSession) {
  if (!packageIds.length) return;
  const values = packageIds.map((value) => new ObjectId(value));
  const count = await db.collection(COLLECTIONS.packages).countDocuments(
    { _id: { $in: values } },
    { session },
  );
  if (count !== values.length) {
    throw new ApiError('VALIDATION_ERROR', 'One or more coupon packages do not exist.', {
      packageIds: 'Use existing package IDs only.',
    });
  }
}

function translateDuplicate(error: unknown): never {
  if (error instanceof MongoServerError && error.code === 11000) {
    throw new ApiError('CONFLICT', 'Coupon code or idempotency key already exists.');
  }
  throw error;
}

export async function listCoupons(db: Db, filters: CouponListQuery, now = new Date()) {
  const query: Document = {};
  if (filters.q) query.code = new RegExp(escapeRegex(filters.q), 'i');
  if (filters.status === 'Expired') {
    query.status = 'Active';
    query.validUntil = { $lt: now };
  } else if (filters.status) {
    query.status = filters.status;
    if (filters.status === 'Active') query.validUntil = { $gte: now };
  }
  const collection = db.collection(COLLECTIONS.coupons);
  const total = await collection.countDocuments(query);
  const documents = await collection.find(query)
    .sort({ updatedAt: -1, _id: 1 })
    .skip((filters.page - 1) * filters.pageSize)
    .limit(filters.pageSize)
    .toArray();
  return {
    coupons: documents.map((document) => couponDto(document, now)),
    page: filters.page,
    pageSize: filters.pageSize,
    total,
    totalPages: Math.ceil(total / filters.pageSize),
  };
}

export async function getCoupon(db: Db, couponId: string, now = new Date()) {
  const document = await db.collection(COLLECTIONS.coupons).findOne({ _id: id(couponId) });
  if (!document) throw new ApiError('NOT_FOUND', 'Coupon not found.');
  return couponDto(document, now);
}

export async function createCoupon(db: Db, input: CouponCreateInput, now = new Date()) {
  await assertPackagesExist(db, input.packageIds);
  const document: Document = {
    _id: new ObjectId(),
    code: input.code,
    status: input.status,
    discountType: input.discountType,
    discountValue: Long.fromNumber(input.discountValue),
    minimumBookingAmount: money(input.minimumBookingAmount),
    maximumDiscount: input.maximumDiscount === null ? null : money(input.maximumDiscount),
    usageLimit: input.usageLimit === null ? null : Long.fromNumber(input.usageLimit),
    perCustomerLimit: Long.fromNumber(input.perCustomerLimit),
    redeemedCount: Long.fromNumber(0),
    validFrom: input.validFrom,
    validUntil: input.validUntil,
    packageIds: input.packageIds.map((value) => new ObjectId(value)),
    createdAt: now,
    updatedAt: now,
  };
  try {
    await db.collection(COLLECTIONS.coupons).insertOne(document);
    return couponDto(document, now);
  } catch (error) {
    return translateDuplicate(error);
  }
}

export async function updateCoupon(
  db: Db,
  couponId: string,
  input: CouponUpdateInput,
  now = new Date(),
) {
  const _id = id(couponId);
  const existing = await db.collection(COLLECTIONS.coupons).findOne({ _id });
  if (!existing) throw new ApiError('NOT_FOUND', 'Coupon not found.');
  const current = couponPolicy(existing);
  const merged = {
    discountType: input.discountType ?? current.discountType,
    discountValue: input.discountValue ?? current.discountValue,
    validFrom: input.validFrom ?? current.validFrom,
    validUntil: input.validUntil ?? current.validUntil,
  };
  const fields = validateCouponPolicy(merged);
  const redeemedCount = existing.redeemedCount === undefined ? 0 : exact(existing.redeemedCount);
  if (input.usageLimit !== undefined && input.usageLimit !== null && input.usageLimit < redeemedCount) {
    fields.usageLimit = `Usage limit cannot be lower than ${redeemedCount} existing redemptions.`;
  }
  if (Object.keys(fields).length) throw new ApiError('VALIDATION_ERROR', 'Coupon policy is invalid.', fields);
  if (input.packageIds) await assertPackagesExist(db, input.packageIds);

  const update: Document = { updatedAt: now };
  if (input.code !== undefined) update.code = input.code;
  if (input.status !== undefined) update.status = input.status;
  if (input.discountType !== undefined) update.discountType = input.discountType;
  if (input.discountValue !== undefined) update.discountValue = Long.fromNumber(input.discountValue);
  if (input.minimumBookingAmount !== undefined) update.minimumBookingAmount = money(input.minimumBookingAmount);
  if (input.maximumDiscount !== undefined) {
    update.maximumDiscount = input.maximumDiscount === null ? null : money(input.maximumDiscount);
  }
  if (input.usageLimit !== undefined) {
    update.usageLimit = input.usageLimit === null ? null : Long.fromNumber(input.usageLimit);
  }
  if (input.perCustomerLimit !== undefined) update.perCustomerLimit = Long.fromNumber(input.perCustomerLimit);
  if (input.validFrom !== undefined) update.validFrom = input.validFrom;
  if (input.validUntil !== undefined) update.validUntil = input.validUntil;
  if (input.packageIds !== undefined) update.packageIds = input.packageIds.map((value) => new ObjectId(value));
  try {
    await db.collection(COLLECTIONS.coupons).updateOne({ _id }, { $set: update });
    return getCoupon(db, couponId, now);
  } catch (error) {
    return translateDuplicate(error);
  }
}

function customerKeyHash(booking: Document): string {
  const identity = booking.userId instanceof ObjectId
    ? `user:${booking.userId.toHexString()}`
    : `guest:${String(booking.guestEmailNormalized ?? '').toLowerCase()}`;
  return createHash('sha256').update(identity).digest('hex');
}

function bookingPrice(booking: Document) {
  return {
    subtotal: exact((booking.subtotal as Document).amount),
    discount: exact((booking.discount as Document).amount),
    serviceFee: exact((booking.serviceFee as Document).amount),
    total: exact((booking.total as Document).amount),
    currency: 'BDT' as const,
  };
}

function applicationResponse(booking: Document, coupon: Document, replayed: boolean) {
  return {
    bookingId: (booking._id as ObjectId).toHexString(),
    reference: booking.reference as string,
    coupon: { id: (coupon._id as ObjectId).toHexString(), code: coupon.code as string },
    price: bookingPrice(booking),
    replayed,
  };
}

export async function applyCouponToBooking(
  db: Db,
  bookingId: string,
  idempotencyKey: string,
  input: CouponApplyInput,
  now = new Date(),
) {
  const bookingObjectId = id(bookingId, 'Booking');
  const session = db.client.startSession();
  try {
    let applied: ReturnType<typeof applicationResponse> | undefined;
    await session.withTransaction(async () => {
      const redemptions = db.collection(COLLECTIONS.couponRedemptions);
      const replay = await redemptions.findOne({ idempotencyKey }, { session });
      if (replay) {
        if (!(replay.bookingId as ObjectId).equals(bookingObjectId)) {
          throw new ApiError('CONFLICT', 'That idempotency key was already used.');
        }
        const [booking, coupon] = await Promise.all([
          db.collection(COLLECTIONS.bookings).findOne({ _id: bookingObjectId }, { session }),
          db.collection(COLLECTIONS.coupons).findOne({ _id: replay.couponId }, { session }),
        ]);
        if (!booking || !coupon) throw new ApiError('SERVICE_ERROR', 'Coupon replay record is incomplete.');
        if (coupon.code !== input.code) {
          throw new ApiError('CONFLICT', 'That idempotency key was already used for another coupon.');
        }
        applied = applicationResponse(booking, coupon, true);
        return;
      }

      const booking = await db.collection(COLLECTIONS.bookings).findOne(
        { _id: bookingObjectId, idempotencyKey },
        { session },
      );
      if (!booking) throw new ApiError('NOT_FOUND', 'Booking not found.');
      if (booking.status !== 'Pending' || booking.submittedAt) {
        throw new ApiError('CONFLICT', 'Coupons can be applied only before booking submission.');
      }
      const coupon = await db.collection(COLLECTIONS.coupons).findOne({ code: input.code }, { session });
      if (!coupon) throw new ApiError('VALIDATION_ERROR', 'Coupon is invalid.');
      if (booking.couponId) {
        if ((booking.couponId as ObjectId).equals(coupon._id as ObjectId)) {
          applied = applicationResponse(booking, coupon, true);
          return;
        }
        throw new ApiError('CONFLICT', 'Only one coupon may be applied to a booking.');
      }

      const subtotal = exact((booking.subtotal as Document).amount);
      const evaluation = evaluateCoupon(couponPolicy(coupon), {
        packageId: (booking.packageId as ObjectId).toHexString(), subtotal, now,
      });
      if (!evaluation.eligible) throw new ApiError('VALIDATION_ERROR', 'Coupon is invalid.', { code: evaluation.reason });

      const keyHash = customerKeyHash(booking);
      const [globalUsage, customerUsage] = await Promise.all([
        redemptions.countDocuments({ couponId: coupon._id }, { session }),
        redemptions.countDocuments({ couponId: coupon._id, customerKeyHash: keyHash }, { session }),
      ]);
      const usageLimit = coupon.usageLimit === null ? null : exact(coupon.usageLimit);
      if (usageLimit !== null && globalUsage >= usageLimit) {
        throw new ApiError('CONFLICT', 'Coupon usage limit has been reached.');
      }
      if (customerUsage >= exact(coupon.perCustomerLimit)) {
        throw new ApiError('CONFLICT', 'Coupon customer usage limit has been reached.');
      }

      const serviceFee = exact((booking.serviceFee as Document).amount);
      const total = Math.max(0, subtotal - evaluation.discount + serviceFee);
      await db.collection(COLLECTIONS.coupons).updateOne(
        { _id: coupon._id },
        { $set: { redeemedCount: Long.fromNumber(globalUsage + 1), updatedAt: now } },
        { session },
      );
      await redemptions.insertOne({
        _id: new ObjectId(),
        couponId: coupon._id,
        bookingId: booking._id,
        userId: booking.userId ?? null,
        customerKeyHash: keyHash,
        discountAmount: money(evaluation.discount),
        idempotencyKey,
        createdAt: now,
      }, { session });
      const bookingUpdate = await db.collection(COLLECTIONS.bookings).updateOne(
        { _id: booking._id, couponId: null, submittedAt: null },
        { $set: { couponId: coupon._id, discount: money(evaluation.discount), total: money(total), updatedAt: now } },
        { session },
      );
      if (bookingUpdate.modifiedCount !== 1) {
        throw new ApiError('CONFLICT', 'Booking coupon changed concurrently.');
      }
      applied = applicationResponse({
        ...booking,
        couponId: coupon._id,
        discount: money(evaluation.discount),
        total: money(total),
        updatedAt: now,
      }, coupon, false);
    });
    if (!applied) throw new ApiError('SERVICE_ERROR', 'Coupon application did not complete.');
    return applied;
  } catch (error) {
    return translateDuplicate(error);
  } finally {
    await session.endSession();
  }
}

export { couponPolicy, exact, money };
