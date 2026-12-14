import { z } from 'zod';

export const CMS_CONTENT_TYPES = ['Page', 'Banner', 'FAQ', 'Terms', 'About', 'Home'] as const;
export const CMS_LANGUAGES = ['en', 'bn'] as const;
export const CMS_STATUSES = ['Draft', 'Published', 'Archived'] as const;

const objectIdString = z.string().regex(/^[a-fA-F0-9]{24}$/, 'Must be a MongoDB ObjectId.');
const plainText = (max: number) =>
  z.string().trim().min(1).max(max).refine((value) => !/<[^>]+>/.test(value), 'HTML is not allowed.');
const optionalPlainText = (max: number) =>
  z.string().trim().max(max).refine((value) => !/<[^>]+>/.test(value), 'HTML is not allowed.').nullable().optional();
const targetUrl = z
  .string()
  .trim()
  .max(2048)
  .refine((value) => {
    if (value.startsWith('/') && !value.startsWith('//')) return true;
    try {
      return new URL(value).protocol === 'https:';
    } catch {
      return false;
    }
  }, 'Use an internal path or an HTTPS URL.')
  .nullable()
  .optional();
const mediaIds = z
  .array(objectIdString)
  .max(20)
  .refine((values) => new Set(values).size === values.length, 'Media IDs must be unique.');

const cmsFields = {
  title: plainText(200),
  body: plainText(50_000),
  status: z.enum(CMS_STATUSES).default('Draft'),
  mediaIds: mediaIds.default([]),
  altText: optionalPlainText(300),
  targetUrl,
  displayOrder: z.number().int().min(0).max(10_000).default(0),
  startsAt: z.string().datetime({ offset: true }).nullable().optional(),
  endsAt: z.string().datetime({ offset: true }).nullable().optional(),
};

function validateInterval(
  value: { startsAt?: string | null; endsAt?: string | null },
  context: z.RefinementCtx,
) {
  if (value.startsAt && value.endsAt && new Date(value.endsAt) <= new Date(value.startsAt)) {
    context.addIssue({ code: 'custom', path: ['endsAt'], message: 'End time must be after start time.' });
  }
}

export const cmsCreateSchema = z
  .object({
    slug: z.string().trim().toLowerCase().regex(/^[a-z0-9]+(?:-[a-z0-9]+)*$/).max(100),
    contentType: z.enum(CMS_CONTENT_TYPES),
    language: z.enum(CMS_LANGUAGES).default('en'),
    ...cmsFields,
  })
  .superRefine(validateInterval);

export const cmsUpdateSchema = z
  .object({
    title: cmsFields.title.optional(),
    body: cmsFields.body.optional(),
    status: z.enum(CMS_STATUSES).optional(),
    mediaIds: mediaIds.optional(),
    altText: cmsFields.altText,
    targetUrl: cmsFields.targetUrl,
    displayOrder: z.number().int().min(0).max(10_000).optional(),
    startsAt: cmsFields.startsAt,
    endsAt: cmsFields.endsAt,
  })
  .refine((value) => Object.keys(value).length > 0, 'At least one field is required.')
  .superRefine(validateInterval);

export const cmsListQuerySchema = z.object({
  contentType: z.enum(CMS_CONTENT_TYPES).optional(),
  status: z.enum(CMS_STATUSES).optional(),
  language: z.enum(CMS_LANGUAGES).optional(),
  page: z.coerce.number().int().min(1).default(1),
  pageSize: z.coerce.number().int().min(1).max(100).default(25),
});

export const cmsLanguageQuerySchema = z.object({
  lang: z.enum(CMS_LANGUAGES).default('en'),
});

export type CmsCreateInput = z.infer<typeof cmsCreateSchema>;
export type CmsUpdateInput = z.infer<typeof cmsUpdateSchema>;
export type CmsListQuery = z.infer<typeof cmsListQuerySchema>;
