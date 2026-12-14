export type CouponPolicy = {
  status: string;
  discountType: 'Fixed' | 'Percentage';
  discountValue: number;
  minimumBookingAmount: number;
  maximumDiscount: number | null;
  validFrom: Date;
  validUntil: Date;
  packageIds: string[];
};

export type CouponContext = {
  packageId: string;
  subtotal: number;
  now: Date;
};

export type CouponEvaluation =
  | { eligible: true; discount: number }
  | { eligible: false; discount: 0; reason: string };

export function evaluateCoupon(policy: CouponPolicy, context: CouponContext): CouponEvaluation {
  if (policy.status !== 'Active') return { eligible: false, discount: 0, reason: 'Coupon is not active.' };
  if (context.now < policy.validFrom || context.now > policy.validUntil) {
    return { eligible: false, discount: 0, reason: 'Coupon is outside its validity period.' };
  }
  if (policy.packageIds.length && !policy.packageIds.includes(context.packageId)) {
    return { eligible: false, discount: 0, reason: 'Coupon does not apply to this package.' };
  }
  if (context.subtotal < policy.minimumBookingAmount) {
    return { eligible: false, discount: 0, reason: 'Booking amount is below the coupon minimum.' };
  }
  const raw = policy.discountType === 'Fixed'
    ? policy.discountValue
    : Math.floor((context.subtotal * policy.discountValue) / 100);
  const capped = policy.maximumDiscount === null ? raw : Math.min(raw, policy.maximumDiscount);
  return { eligible: true, discount: Math.min(context.subtotal, Math.max(0, capped)) };
}

export function validateCouponPolicy(policy: {
  discountType: 'Fixed' | 'Percentage';
  discountValue: number;
  validFrom: Date;
  validUntil: Date;
}): Record<string, string> {
  const fields: Record<string, string> = {};
  if (policy.validUntil <= policy.validFrom) fields.validUntil = 'Expiry must be after the start time.';
  if (policy.discountType === 'Percentage' && policy.discountValue > 100) {
    fields.discountValue = 'Percentage cannot exceed 100.';
  }
  return fields;
}
