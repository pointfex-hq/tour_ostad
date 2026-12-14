// RH-03: Request validation helper (zod is already a project dependency).
// All writes validate requiredness, type, length, ranges, enums and state
// transitions server-side (NFR-SEC-005) and return 422 field errors.
import { z } from 'zod';
import { ApiError } from './api-envelope';

export async function parseJsonBody<T extends z.ZodTypeAny>(
  request: Request,
  schema: T,
  maxBytes = 1_000_000,
): Promise<z.infer<T>> {
  const length = Number(request.headers.get('content-length') ?? 0);
  if (length > maxBytes) {
    throw new ApiError('VALIDATION_ERROR', `Request body exceeds the ${maxBytes}-byte limit.`);
  }
  let json: unknown;
  try {
    json = await request.json();
  } catch {
    throw new ApiError('VALIDATION_ERROR', 'Request body must be valid JSON.');
  }
  const result = schema.safeParse(json);
  if (!result.success) {
    const fields: Record<string, string> = {};
    for (const issue of result.error.issues) {
      fields[issue.path.join('.') || 'body'] = issue.message;
    }
    throw new ApiError('VALIDATION_ERROR', 'Request failed validation. Fix the highlighted fields.', fields);
  }
  return result.data;
}
