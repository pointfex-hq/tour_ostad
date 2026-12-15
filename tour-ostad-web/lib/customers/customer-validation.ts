import { z } from 'zod';

export const customerListQuerySchema = z.object({
  q: z.string().trim().min(1).max(120).optional(),
  status: z.enum(['Unverified', 'Active', 'Blocked', 'Disabled']).optional(),
  page: z.coerce.number().int().min(1).default(1),
  pageSize: z.coerce.number().int().min(1).max(100).default(25),
}).strict();

export const customerBookingQuerySchema = z.object({
  bookingPage: z.coerce.number().int().min(1).default(1),
  bookingPageSize: z.coerce.number().int().min(1).max(100).default(25),
}).strict();

export const customerAccessChangeSchema = z.object({
  reason: z.string().trim().min(3).max(500),
}).strict();

export type CustomerListQuery = z.infer<typeof customerListQuerySchema>;
export type CustomerBookingQuery = z.infer<typeof customerBookingQuerySchema>;
