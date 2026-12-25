import { z } from 'zod';

export const departureStatuses = [
  'Draft',
  'Published',
  'Scheduled',
  'InProgress',
  'Completed',
  'Cancelled',
] as const;

const objectId = z.string().regex(/^[a-f\d]{24}$/i, 'Use a valid MongoDB ObjectId.');
const calendarDate = /^\d{4}-\d{2}-\d{2}$/;
const zonedDateTime = /^\d{4}-\d{2}-\d{2}T\d{2}:\d{2}:\d{2}(?:\.\d{1,3})?(?:Z|[+-]\d{2}:\d{2})$/;
function bangladeshToday() {
  return new Intl.DateTimeFormat('en-CA', {
    timeZone: 'Asia/Dhaka',
    year: 'numeric',
    month: '2-digit',
    day: '2-digit',
  }).format(new Date());
}
const isoDate = z
  .string()
  .trim()
  .refine((value) => calendarDate.test(value) || zonedDateTime.test(value), 'Use an ISO date or date-time with timezone.')
  .refine((value) => {
    if (Number.isNaN(Date.parse(value))) return false;
    if (!calendarDate.test(value)) return true;
    return new Date(`${value}T00:00:00.000Z`).toISOString().slice(0, 10) === value;
  }, 'Use a valid calendar date.');
const nullableIsoDate = isoDate.nullable().optional();
const money = z.number().int().min(0).max(Number.MAX_SAFE_INTEGER);

export const departurePricesSchema = z
  .object({ adult: money, child: money, infant: money })
  .strict();

const departureFields = {
  startDate: isoDate,
  endDate: isoDate,
  meetingPoint: z.string().trim().min(3).max(300),
  capacity: z.number().int().min(1).max(10_000),
  bookingOpensAt: nullableIsoDate,
  bookingClosesAt: nullableIsoDate,
  cancellationCutoffHours: z.number().int().min(0).max(8_760).default(48),
};

export const departureCreateSchema = z
  .object({
    ...departureFields,
    prices: departurePricesSchema,
  })
  .strict()
  .superRefine((value, context) => {
    const today = bangladeshToday();
    if (value.startDate.slice(0, 10) < today) {
      context.addIssue({
        code: 'custom',
        path: ['startDate'],
        message: 'Choose today or a future departure date.',
      });
    }
  });

export const departureUpdateSchema = z
  .object({
    startDate: isoDate.optional(),
    endDate: isoDate.optional(),
    meetingPoint: departureFields.meetingPoint.optional(),
    capacity: departureFields.capacity.optional(),
    bookingOpensAt: nullableIsoDate,
    bookingClosesAt: nullableIsoDate,
    cancellationCutoffHours: z.number().int().min(0).max(8_760).optional(),
    prices: departurePricesSchema.partial().refine((value) => Object.keys(value).length > 0, {
      message: 'Provide at least one price tier.',
    }).optional(),
  })
  .strict()
  .refine((value) => Object.keys(value).length > 0, {
    message: 'Provide at least one departure field.',
  })
  .superRefine((value, context) => {
    if (value.startDate && value.startDate.slice(0, 10) < bangladeshToday()) {
      context.addIssue({
        code: 'custom',
        path: ['startDate'],
        message: 'Choose today or a future departure date.',
      });
    }
  });

export const departureListQuerySchema = z.object({
  packageId: objectId.optional(),
  status: z.enum(departureStatuses).optional(),
  from: isoDate.optional(),
  to: isoDate.optional(),
  page: z.coerce.number().int().min(1).default(1),
  pageSize: z.coerce.number().int().min(1).max(100).default(25),
});

export const departureCancelSchema = z
  .object({ reason: z.string().trim().min(5).max(500) })
  .strict();

export type DepartureStatus = (typeof departureStatuses)[number];
export type DepartureCreateInput = z.infer<typeof departureCreateSchema>;
export type DepartureUpdateInput = z.infer<typeof departureUpdateSchema>;
