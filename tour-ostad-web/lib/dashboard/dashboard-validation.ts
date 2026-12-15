import { z } from 'zod';

export const dashboardQuerySchema = z.object({
  months: z.coerce.number().int().refine(
    (value): value is 1 | 3 | 6 | 12 => [1, 3, 6, 12].includes(value),
    'Reporting period must be 1, 3, 6, or 12 months.',
  ).default(3),
}).strict();

export type DashboardQuery = z.infer<typeof dashboardQuerySchema>;
