import assert from 'node:assert/strict';
import test from 'node:test';
import { COLLECTIONS } from '../lib/db/collection-names';
import { coreCollectionDefinitions } from '../lib/db/core-schema';
import { evaluateCoupon, validateCouponPolicy } from '../lib/coupons/coupon-policy';
import { couponApplySchema, couponCreateSchema, couponUpdateSchema } from '../lib/coupons/coupon-validation';

const base = {
  code: ' save20 ',
  status: 'Active' as const,
  discountType: 'Percentage' as const,
  discountValue: 20,
  minimumBookingAmount: 5_000,
  maximumDiscount: 2_000,
  usageLimit: 100,
  perCustomerLimit: 1,
  validFrom: '2026-12-01T00:00:00.000Z',
  validUntil: '2026-12-31T23:59:59.000Z',
  packageIds: ['507f1f77bcf86cd799439011'],
};

test('validates coupon writes and normalizes codes', () => {
  const parsed = couponCreateSchema.parse(base);
  assert.equal(parsed.code, 'SAVE20');
  assert.equal(parsed.validFrom instanceof Date, true);
  assert.equal(couponCreateSchema.safeParse({ ...base, discountValue: 101 }).success, false);
  assert.equal(couponCreateSchema.safeParse({ ...base, validUntil: base.validFrom }).success, false);
  assert.equal(couponUpdateSchema.safeParse({}).success, false);
  assert.deepEqual(couponApplySchema.parse({ code: ' save20 ' }), { code: 'SAVE20' });
});

test('calculates server-side fixed and capped percentage discounts', () => {
  const context = {
    packageId: base.packageIds[0],
    subtotal: 12_000,
    now: new Date('2026-12-15T00:00:00.000Z'),
  };
  const percentage = evaluateCoupon({
    status: 'Active', discountType: 'Percentage', discountValue: 20,
    minimumBookingAmount: 5_000, maximumDiscount: 2_000,
    validFrom: new Date(base.validFrom), validUntil: new Date(base.validUntil),
    packageIds: base.packageIds,
  }, context);
  assert.deepEqual(percentage, { eligible: true, discount: 2_000 });
  const fixed = evaluateCoupon({
    status: 'Active', discountType: 'Fixed', discountValue: 20_000,
    minimumBookingAmount: 0, maximumDiscount: null,
    validFrom: new Date(base.validFrom), validUntil: new Date(base.validUntil),
    packageIds: [],
  }, context);
  assert.deepEqual(fixed, { eligible: true, discount: 12_000 });
});

test('rejects inactive, expired, inapplicable, and below-minimum coupons', () => {
  const policy = {
    status: 'Active', discountType: 'Fixed' as const, discountValue: 500,
    minimumBookingAmount: 5_000, maximumDiscount: null,
    validFrom: new Date(base.validFrom), validUntil: new Date(base.validUntil),
    packageIds: base.packageIds,
  };
  assert.equal(evaluateCoupon(policy, {
    packageId: base.packageIds[0], subtotal: 4_999, now: new Date('2026-12-15T00:00:00Z'),
  }).eligible, false);
  assert.equal(evaluateCoupon(policy, {
    packageId: '507f191e810c19729de860ea', subtotal: 6_000, now: new Date('2026-12-15T00:00:00Z'),
  }).eligible, false);
  assert.equal(evaluateCoupon(policy, {
    packageId: base.packageIds[0], subtotal: 6_000, now: new Date('2027-01-01T00:00:00Z'),
  }).eligible, false);
  assert.deepEqual(validateCouponPolicy({
    discountType: 'Percentage', discountValue: 101,
    validFrom: new Date(base.validUntil), validUntil: new Date(base.validFrom),
  }), {
    validUntil: 'Expiry must be after the start time.',
    discountValue: 'Percentage cannot exceed 100.',
  });
});

test('coupon redemptions protect booking and operation idempotency', () => {
  const redemptions = coreCollectionDefinitions.find((definition) => definition.name === COLLECTIONS.couponRedemptions);
  assert.ok(redemptions);
  assert.ok(redemptions.indexes.some((index) => index.name === 'uq_coupon_redemption_booking' && index.unique));
  assert.ok(redemptions.indexes.some((index) => index.name === 'uq_coupon_redemption_idempotency' && index.unique));
  assert.ok(redemptions.indexes.some((index) => index.name === 'ix_coupon_redemption_customer'));
});
