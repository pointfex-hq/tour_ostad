import { z } from 'zod';

const objectId = z.string().regex(/^[a-f\d]{24}$/i);
const isoDate = z.string().datetime({ offset: true }).transform((value) => new Date(value));
const status = z.enum(['Draft', 'Active', 'Disabled']);
const discountType = z.enum(['Fixed', 'Percentage']);

const couponFields = {
  code: z.string().trim().min(2).max(40).regex(/^[A-Za-z0-9_-]+$/).transform((value) => value.toUpperCase()),
  status,
  discountType,
  discountValue: z.number().int().min(1).max(Number.MAX_SAFE_INTEGER),
  minimumBookingAmount: z.number().int().min(0).max(Number.MAX_SAFE_INTEGER),
  maximumDiscount: z.number().int().min(1).max(Number.MAX_SAFE_INTEGER).nullable(),
  usageLimit: z.number().int().min(1).max(10_000_000).nullable(),
  perCustomerLimit: z.number().int().min(1).max(1_000),
  validFrom: isoDate,
  validUntil: isoDate,
  packageIds: z.array(objectId).max(1_000).refine((values) => new Set(values).size === values.length, 'Package IDs must be unique.'),
};

export const couponCreateSchema = z.object(couponFields).strict().superRefine((value, context) => {
  if (value.validUntil <= value.validFrom) {
    context.addIssue({ code: z.ZodIssueCode.custom, path: ['validUntil'], message: 'Expiry must be after the start time.' });
  }
  if (value.discountType === 'Percentage' && value.discountValue > 100) {
    context.addIssue({ code: z.ZodIssueCode.custom, path: ['discountValue'], message: 'Percentage cannot exceed 100.' });
  }
});

export const couponUpdateSchema = z.object(couponFields).partial().strict().refine(
  (value) => Object.keys(value).length > 0,
  { message: 'Provide at least one coupon field.' },
);

export const couponListQuerySchema = z.object({
  q: z.string().trim().max(80).optional(),
  status: z.enum(['Draft', 'Active', 'Disabled', 'Expired']).optional(),
  page: z.coerce.number().int().min(1).default(1),
  pageSize: z.coerce.number().int().min(1).max(100).default(25),
});

export const couponApplySchema = z.object({
  code: z.string().trim().min(2).max(40).transform((value) => value.toUpperCase()),
}).strict();

export type CouponCreateInput = z.infer<typeof couponCreateSchema>;
export type CouponUpdateInput = z.infer<typeof couponUpdateSchema>;
export type CouponApplyInput = z.infer<typeof couponApplySchema>;
export type CouponListQuery = z.infer<typeof couponListQuerySchema>;
