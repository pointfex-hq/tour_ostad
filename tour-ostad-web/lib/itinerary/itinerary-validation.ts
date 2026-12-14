import { z } from 'zod';

const objectId = z.string().regex(/^[a-f\d]{24}$/i, 'Use a valid MongoDB ObjectId.');
const nullableText = (maximum: number) => z.string().trim().min(1).max(maximum).nullable().optional();

export const itineraryDayCreateSchema = z
  .object({
    dayNumber: z.number().int().min(1).max(90).optional(),
    title: z.string().trim().min(3).max(160),
    titleBn: nullableText(160),
    body: z.string().trim().min(10).max(5_000),
    bodyBn: nullableText(5_000),
    location: nullableText(240),
    mediaIds: z.array(objectId).max(20).default([]),
  })
  .strict();

export const itineraryDayUpdateSchema = itineraryDayCreateSchema
  .omit({ dayNumber: true })
  .partial()
  .safeExtend({ mediaIds: itineraryDayCreateSchema.shape.mediaIds.unwrap().optional() })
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
