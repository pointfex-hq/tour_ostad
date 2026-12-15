import { z } from 'zod';

const calendarDate = /^\d{4}-\d{2}-\d{2}$/;
const isoDate = z.string().trim().refine((value) => {
  if (!calendarDate.test(value)) return false;
  return new Date(`${value}T00:00:00.000Z`).toISOString().slice(0, 10) === value;
}, 'Use a valid ISO date (YYYY-MM-DD).');

const frontendSorts = [
  'Sort: Recommended',
  'Price: low to high',
  'Price: high to low',
  'Duration: shortest first',
] as const;
const canonicalSorts = ['recommended', 'price_asc', 'price_desc', 'duration_asc', 'departure_asc', 'newest'] as const;

export const catalogQuerySchema = z
  .object({
    q: z.string().trim().max(160).optional(),
    destination: z.string().trim().min(1).max(120).optional(),
    minPrice: z.coerce.number().int().min(0).max(Number.MAX_SAFE_INTEGER).optional(),
    maxPrice: z.coerce.number().int().min(0).max(Number.MAX_SAFE_INTEGER).optional(),
    durationMin: z.coerce.number().int().min(1).max(90).optional(),
    durationMax: z.coerce.number().int().min(1).max(90).optional(),
    duration: z.enum(['Any duration', '1-2 days', '3-4 days', 'Custom duration']).optional(),
    departureFrom: isoDate.optional(),
    departureTo: isoDate.optional(),
    difficulty: z.enum(['easy', 'moderate', 'challenging']).optional(),
    type: z.enum(['easy', 'moderate', 'challenging', 'All trip styles']).optional(),
    sort: z.union([z.enum(canonicalSorts), z.enum(frontendSorts)]).default('recommended'),
    page: z.coerce.number().int().min(1).default(1),
    pageSize: z.coerce.number().int().min(1).max(100).default(12),
    lang: z.enum(['en', 'bn']).default('en'),
  })
  .superRefine((value, context) => {
    if (value.minPrice !== undefined && value.maxPrice !== undefined && value.minPrice > value.maxPrice) {
      context.addIssue({ code: 'custom', path: ['minPrice'], message: 'Minimum price cannot exceed maximum price.' });
    }
    if (value.durationMin !== undefined && value.durationMax !== undefined && value.durationMin > value.durationMax) {
      context.addIssue({ code: 'custom', path: ['durationMin'], message: 'Minimum duration cannot exceed maximum duration.' });
    }
    if (value.departureFrom && value.departureTo && value.departureFrom > value.departureTo) {
      context.addIssue({ code: 'custom', path: ['departureFrom'], message: 'Departure start cannot exceed departure end.' });
    }
    if (value.difficulty && value.type && value.type !== 'All trip styles' && value.difficulty !== value.type) {
      context.addIssue({ code: 'custom', path: ['type'], message: 'Type and difficulty filters conflict.' });
    }
  });

export type CatalogQueryInput = z.infer<typeof catalogQuerySchema>;

export type CatalogFilters = {
  q?: string;
  destination?: string;
  minPrice?: number;
  maxPrice?: number;
  durationMin?: number;
  durationMax?: number;
  departureFrom?: string;
  departureTo?: string;
  difficulty?: 'easy' | 'moderate' | 'challenging';
  sort: (typeof canonicalSorts)[number];
  page: number;
  pageSize: number;
  lang: 'en' | 'bn';
};

export function normalizeCatalogQuery(input: CatalogQueryInput): CatalogFilters {
  const durationRange =
    input.duration === '1-2 days'
      ? { durationMin: 1, durationMax: 2 }
      : input.duration === '3-4 days'
        ? { durationMin: 3, durationMax: 4 }
        : {};
  const sortMap: Record<string, CatalogFilters['sort']> = {
    'Sort: Recommended': 'recommended',
    'Price: low to high': 'price_asc',
    'Price: high to low': 'price_desc',
    'Duration: shortest first': 'duration_asc',
  };
  return {
    ...(input.q ? { q: input.q } : {}),
    ...(input.destination ? { destination: input.destination } : {}),
    ...(input.minPrice !== undefined ? { minPrice: input.minPrice } : {}),
    ...(input.maxPrice !== undefined ? { maxPrice: input.maxPrice } : {}),
    ...durationRange,
    ...(input.durationMin !== undefined ? { durationMin: input.durationMin } : {}),
    ...(input.durationMax !== undefined ? { durationMax: input.durationMax } : {}),
    ...(input.departureFrom ? { departureFrom: input.departureFrom } : {}),
    ...(input.departureTo ? { departureTo: input.departureTo } : {}),
    ...(input.difficulty
      ? { difficulty: input.difficulty }
      : input.type && input.type !== 'All trip styles'
        ? { difficulty: input.type }
        : {}),
    sort: sortMap[input.sort] ?? (input.sort as CatalogFilters['sort']),
    page: input.page,
    pageSize: input.pageSize,
    lang: input.lang,
  };
}
