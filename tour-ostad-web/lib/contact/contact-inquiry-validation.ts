import { z } from 'zod';

export const contactInquirySchema = z.object({
  name: z.string().trim().min(2).max(120),
  email: z.string().trim().email().max(254).toLowerCase(),
  topic: z.enum(['A tour question', 'Booking support', 'Custom tour']),
  mobile: z.string().trim().max(30).optional().refine(
    (value) => !value || /^\+?[0-9][0-9\s()-]{6,19}$/.test(value),
    'Enter a valid phone number.',
  ),
  message: z.string().trim().min(5).max(2000),
}).strict();

export const contactInquiryStatusSchema = z.enum(['New', 'InProgress', 'Resolved']);
