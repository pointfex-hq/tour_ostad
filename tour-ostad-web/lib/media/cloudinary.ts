import { createHash } from 'node:crypto';
import { z } from 'zod';

export const MAX_PACKAGE_IMAGE_BYTES = 5 * 1024 * 1024;
export const PACKAGE_IMAGE_MIME_TYPES = [
  'image/avif',
  'image/jpeg',
  'image/png',
  'image/webp',
] as const;

export const packageImageUploadSchema = z.object({
  alt: z.string().trim().min(3, 'Add descriptive alt text.').max(160),
  mimeType: z.enum(PACKAGE_IMAGE_MIME_TYPES),
  bytes: z.number().int().min(1).max(MAX_PACKAGE_IMAGE_BYTES),
});

export const packageImageAltUpdateSchema = z.object({
  alt: z.string().trim().min(3, 'Alt text must be at least 3 characters.').max(160),
}).strict();

export function signCloudinaryUpload(
  parameters: Record<string, string | number>,
  apiSecret: string,
): string {
  const signedParameters = Object.entries(parameters)
    .sort(([left], [right]) => left.localeCompare(right))
    .map(([key, value]) => `${key}=${value}`)
    .join('&');
  return createHash('sha1').update(`${signedParameters}${apiSecret}`).digest('hex');
}
