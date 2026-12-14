import { z } from 'zod';

const participant = z.object({
  name: z.string().trim().min(2).max(160),
  type: z.enum(['adult', 'child', 'infant']),
  mobile: z.string().trim().min(8).max(20).nullable().optional(),
  emergencyContact: z.object({
    name: z.string().trim().min(2).max(160),
    mobile: z.string().trim().min(8).max(20),
  }).strict().nullable().optional(),
}).strict();

export const bookingSubmitSchema = z.object({
  participantDetails: z.array(participant).min(1).max(50),
}).strict();

export type BookingSubmitInput = z.infer<typeof bookingSubmitSchema>;

export function validateParticipantCounts(
  details: BookingSubmitInput['participantDetails'],
  expected: { adult: number; child: number; infant: number },
): void {
  const actual = { adult: 0, child: 0, infant: 0 };
  for (const participant of details) actual[participant.type] += 1;
  if (actual.adult !== expected.adult || actual.child !== expected.child || actual.infant !== expected.infant) {
    throw new Error('Participant details must match the held adult, child, and infant counts.');
  }
}
