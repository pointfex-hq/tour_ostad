import { z } from 'zod';

export const seatHoldSchema = z.object({
  departureId: z.string().regex(/^[a-f\d]{24}$/i),
  participants: z.object({
    adult: z.number().int().min(1).max(50),
    child: z.number().int().min(0).max(50),
    infant: z.number().int().min(0).max(50),
  }).strict(),
  contact: z.object({
    name: z.string().trim().min(2).max(160),
    email: z.string().trim().email().max(254),
    mobile: z.string().trim().min(8).max(20),
  }).strict(),
}).strict().refine(
  (value) => value.participants.adult + value.participants.child + value.participants.infant <= 50,
  { path: ['participants'], message: 'A hold may contain at most 50 travellers.' },
);

export type SeatHoldInput = z.infer<typeof seatHoldSchema>;

export function requireIdempotencyKey(request: Request): string {
  const key = request.headers.get('idempotency-key')?.trim();
  if (!key || key.length < 8 || key.length > 200) {
    throw new Error('A valid Idempotency-Key header is required.');
  }
  return key;
}
