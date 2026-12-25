import { z } from 'zod';
const optional = z.string().trim().max(1000).optional();
const phone = z
  .string()
  .trim()
  .regex(/^\+?[0-9]{7,15}$/);
const date = z.string().date();
const fields = z
  .object({
    name: z.string().trim().min(2).max(120),
    email: z.string().email().max(254),
    mobile: phone,
    whatsapp: phone.or(z.literal('')).optional(),
    destination: z.string().trim().min(2).max(150),
    additional: optional,
    type: z.enum([
      'Adventure',
      'Nature & Relaxation',
      'Historical & Cultural',
      'Beach & Island',
      'Family Tour',
      'Honeymoon',
      'Group Tour',
      'Other',
    ]),
    start: date,
    end: date,
    flexible: z.boolean(),
    adults: z.number().int().min(1).max(999),
    children: z.number().int().min(0).max(999),
    infants: z.number().int().min(0).max(999),
    group: z.enum([
      'Solo',
      'Couple',
      'Family',
      'Friends',
      'Corporate',
      'Other',
    ]),
    budget: z.number().positive().max(1e9),
    basis: z.enum(['Per person', 'Total group']),
    stay: z.enum(['Budget', 'Standard', 'Premium', 'Luxury']),
    transport: z.enum([
      'Bus',
      'Train',
      'Flight',
      'Private Vehicle',
      'No Preference',
    ]),
    activities: optional,
    food: optional,
    requirements: optional,
    notes: optional,
  })
  .strict();
export const planFields = {
  group: fields.shape.group.options,
  basis: fields.shape.basis.options,
  type: fields.shape.type.options,
  stay: fields.shape.stay.options,
  transport: fields.shape.transport.options,
};
export const plan = fields.refine((v) => v.end >= v.start, {
  message: 'End date must follow the start date.',
  path: ['end'],
});
export const stages = ['New', 'Reviewing', 'Contacted', 'Closed'] as const;
export function days(start: string, end: string) {
  return (Date.parse(end) - Date.parse(start)) / 86400000 + 1;
}
