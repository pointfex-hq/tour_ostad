import { z } from 'zod';

const plainText = (min: number, max: number) =>
  z
    .string()
    .trim()
    .min(min)
    .max(max)
    .refine((value) => !/<[^>]+>/.test(value), 'HTML is not allowed.');

export const reviewCreateSchema = z.object({
  rating: z.number().int().min(1).max(5),
  title: plainText(1, 120).nullable().optional(),
  body: plainText(10, 5_000),
  publicDisplayName: plainText(2, 80).nullable().optional(),
  mediaIds: z
    .array(z.string().regex(/^[a-fA-F0-9]{24}$/, 'Must be a MongoDB ObjectId.'))
    .max(5)
    .refine((values) => new Set(values).size === values.length, 'Media IDs must be unique.')
    .default([]),
});

export const reviewModerationSchema = z
  .object({
    status: z.enum(['Published', 'Hidden']),
    reason: plainText(3, 1_000).nullable().optional(),
  })
  .superRefine((value, context) => {
    if (value.status === 'Hidden' && !value.reason) {
      context.addIssue({ code: 'custom', path: ['reason'], message: 'A reason is required when hiding a review.' });
    }
  });

export const reviewResponseSchema = z.object({
  response: plainText(2, 2_000),
});

export const publicReviewQuerySchema = z.object({
  page: z.coerce.number().int().min(1).default(1),
  pageSize: z.coerce.number().int().min(1).max(50).default(10),
});

export const adminReviewQuerySchema = z.object({
  status: z.enum(['Pending', 'Published', 'Hidden']).optional(),
  packageId: z.string().regex(/^[a-fA-F0-9]{24}$/).optional(),
  rating: z.coerce.number().int().min(1).max(5).optional(),
  page: z.coerce.number().int().min(1).default(1),
  pageSize: z.coerce.number().int().min(1).max(100).default(25),
});

export type ReviewCreateInput = z.infer<typeof reviewCreateSchema>;
export type ReviewModerationInput = z.infer<typeof reviewModerationSchema>;
export type AdminReviewQuery = z.infer<typeof adminReviewQuerySchema>;
