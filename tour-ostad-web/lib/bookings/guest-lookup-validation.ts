import { z } from 'zod';

export const guestLookupSchema = z.object({
  reference: z.string().trim().min(4).max(32).transform((value) => value.toUpperCase()),
  email: z.string().trim().email().max(254).transform((value) => value.toLowerCase()),
}).strict();

export type GuestLookupInput = z.infer<typeof guestLookupSchema>;
