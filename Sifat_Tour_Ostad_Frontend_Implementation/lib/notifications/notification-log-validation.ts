import { z } from 'zod';

export const notificationLogQuerySchema = z.object({
  status: z.enum(['Queued', 'Sending', 'Sent', 'Failed', 'Read']).optional(),
  channel: z.enum(['InApp', 'Email', 'SMS', 'WhatsApp']).optional(),
  templateKey: z.string().trim().min(1).max(128).optional(),
  subjectType: z.string().trim().min(1).max(64).optional(),
  from: z.string().datetime({ offset: true }).optional(),
  to: z.string().datetime({ offset: true }).optional(),
  page: z.coerce.number().int().min(1).default(1),
  pageSize: z.coerce.number().int().min(1).max(100).default(25),
});

export type NotificationLogQuery = z.infer<typeof notificationLogQuerySchema>;
