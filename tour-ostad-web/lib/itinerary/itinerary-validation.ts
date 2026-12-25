import { z } from 'zod';

const objectId = z.string().regex(/^[a-f\d]{24}$/i, 'Use a valid MongoDB ObjectId.');
const nullableText = (maximum: number) => z.string().trim().min(1).max(maximum).nullable().optional();
const scheduleSlotSchema = z
  .object({
    time: z.string().regex(/^(?:[01]\d|2[0-3]):[0-5]\d$/, 'Use 24-hour time, such as 08:30.'),
    window: z.string().trim().min(2).max(40),
    activity: z
      .string()
      .trim()
      .min(3)
      .max(30_000)
      .refine(
        (value) => value.split(/\s+/).filter(Boolean).length <= 500,
        'Schedule activity must be 500 words or fewer.',
      ),
  })
  .strict();

export const itineraryDayCreateSchema = z
  .object({
    dayNumber: z.number().int().min(1).max(90).optional(),
    title: z.string().trim().min(3).max(160),
    titleBn: nullableText(160),
    body: z
      .string()
      .trim()
      .min(10, 'Event details must be at least 10 characters.')
      .max(30_000, 'Event details must be 30,000 characters or fewer.')
      .refine(
        (value) => value.split(/\s+/).filter(Boolean).length <= 500,
        'Event details must be 500 words or fewer.',
      ),
    bodyBn: nullableText(5_000),
    location: nullableText(240),
    mediaIds: z.array(objectId).max(20).default([]),
    slots: z.array(scheduleSlotSchema).max(24).default([]),
  })
  .strict();

export const itineraryDayUpdateSchema = itineraryDayCreateSchema
  .omit({ dayNumber: true })
  .partial()
  .safeExtend({
    mediaIds: itineraryDayCreateSchema.shape.mediaIds.unwrap().optional(),
    slots: itineraryDayCreateSchema.shape.slots.unwrap().optional(),
  })
  .refine((value) => Object.keys(value).length > 0, {
    message: 'Provide at least one itinerary field.',
  });

export const itineraryReorderSchema = z
  .object({
    orderedDayIds: z
      .array(objectId)
      .min(1)
      .max(90)
      .refine((ids) => new Set(ids).size === ids.length, 'Each itinerary day must appear exactly once.'),
  })
  .strict();

export type ItineraryDayCreateInput = z.infer<typeof itineraryDayCreateSchema>;
export type ItineraryDayUpdateInput = z.infer<typeof itineraryDayUpdateSchema>;
export type ItineraryReorderInput = z.infer<typeof itineraryReorderSchema>;
