import { z } from 'zod';

export const companySettingsSchema = z.object({
  companyName: z.string().trim().min(2).max(120),
  brandName: z.string().trim().min(1).max(80),
  brandLogoUrl: z.string().max(2048).regex(
    /^(?:|https:\/\/res\.cloudinary\.com\/[A-Za-z0-9_-]+\/image\/upload\/[A-Za-z0-9_.,/-]+)$/,
    'Logo must be an uploaded Cloudinary image.',
  ),
  supportEmail: z.string().trim().email().max(254).toLowerCase(),
  supportPhone: z.string().trim().min(8).max(24).regex(/^[+\d\s().-]+$/),
  holdDurationMinutes: z.number().int().min(5).max(60),
  currency: z.literal('BDT'),
  timezone: z.literal('Asia/Dhaka'),
}).strict();

export const companyBrandingSchema = z.object({
  brandName: companySettingsSchema.shape.brandName.optional(),
  brandLogoUrl: companySettingsSchema.shape.brandLogoUrl.optional(),
}).strict();
