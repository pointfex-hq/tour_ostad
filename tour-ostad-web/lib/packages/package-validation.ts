import { z } from 'zod';

const nullableText = z.string().trim().max(5_000).nullable().optional();

export const packageCreateSchema = z.object({
  slug: z
    .string()
    .trim()
    .min(3)
    .max(120)
    .regex(/^[a-z0-9]+(?:-[a-z0-9]+)*$/, 'Use lowercase letters, numbers, and hyphens.'),
  title: z.string().trim().min(3).max(160),
  titleBn: z.string().trim().min(1).max(160).nullable().optional(),
  description: z.string().trim().min(20).max(5_000),
  descriptionBn: nullableText,
  destination: z.string().trim().min(2).max(120),
  durationDays: z.number().int().min(1).max(90),
  difficulty: z.enum(['easy', 'moderate', 'challenging']),
  confirmationMode: z.enum(['AutoPayment', 'AdminApproval']).optional(),
  startingPrice: z.number().int().min(0).max(Number.MAX_SAFE_INTEGER),
  inclusions: z.array(z.string().trim().min(1).max(240)).max(100).default([]),
  exclusions: z.array(z.string().trim().min(1).max(240)).max(100).default([]),
  terms: nullableText,
  cancellationPolicy: nullableText,
  faq: z
    .array(
      z.object({
        question: z.string().trim().min(3).max(500),
        answer: z.string().trim().min(3).max(2_000),
      }),
    )
    .max(50)
    .default([]),
  coverMediaId: z.string().regex(/^[a-f\d]{24}$/i).nullable().optional(),
  galleryMediaIds: z.array(z.string().regex(/^[a-f\d]{24}$/i)).max(30).default([]),
});

export const packageUpdateSchema = packageCreateSchema.partial().safeExtend({
  inclusions: packageCreateSchema.shape.inclusions.unwrap().optional(),
  exclusions: packageCreateSchema.shape.exclusions.unwrap().optional(),
  faq: packageCreateSchema.shape.faq.unwrap().optional(),
  galleryMediaIds: packageCreateSchema.shape.galleryMediaIds.unwrap().optional(),
}).refine(
  (value) => Object.keys(value).length > 0,
  { message: 'Provide at least one package field.' },
);

export const adminPackageListQuerySchema = z.object({
  q: z.string().trim().max(160).optional(),
  status: z.enum(['Draft', 'Published', 'Archived']).optional(),
  page: z.coerce.number().int().min(1).default(1),
  pageSize: z.coerce.number().int().min(1).max(100).default(25),
});

export type PackageCreateInput = z.infer<typeof packageCreateSchema>;
export type PackageUpdateInput = z.infer<typeof packageUpdateSchema>;
