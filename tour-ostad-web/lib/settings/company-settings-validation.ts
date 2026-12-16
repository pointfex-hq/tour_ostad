import { z } from 'zod';

export const companySettingsSchema = z.object({
  companyName: z.string().trim().min(2).max(120),
  supportEmail: z.string().trim().email().max(254).toLowerCase(),
  supportPhone: z.string().trim().min(8).max(24).regex(/^[+\d\s().-]+$/),
  holdDurationMinutes: z.number().int().min(5).max(60),
  currency: z.literal('BDT'),
  timezone: z.literal('Asia/Dhaka'),
}).strict();
