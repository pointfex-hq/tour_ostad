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
  const reader = request.body?.getReader();
  try {
    if (!reader) throw new SyntaxError();
    const decoder = new TextDecoder();
    const parts: string[] = [];
    let bytes = 0;
    while (true) {
      const { value, done } = await reader.read();
      if (done) break;
      bytes += value.byteLength;
      if (bytes > maxBytes) {
        void reader.cancel().catch(() => {});
        throw new ApiError('VALIDATION_ERROR', `Request body exceeds the ${maxBytes}-byte limit.`);
      }
      parts.push(decoder.decode(value, { stream: true }));
    }
    parts.push(decoder.decode());
    json = JSON.parse(parts.join(''));
  } catch (error) {
    if (error instanceof ApiError) throw error;
    throw new ApiError('VALIDATION_ERROR', 'Request body must be valid JSON.');
  } finally {
    reader?.releaseLock();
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
