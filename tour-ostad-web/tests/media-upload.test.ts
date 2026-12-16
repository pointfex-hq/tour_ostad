import assert from 'node:assert/strict';
import test from 'node:test';
import {
  MAX_PACKAGE_IMAGE_BYTES,
  packageImageAltUpdateSchema,
  packageImageUploadSchema,
  signCloudinaryUpload,
} from '../lib/media/cloudinary';
import {
  legacyUnsplashAttribution,
  resizeLegacyUnsplashImageUrl,
} from '../lib/media/legacy-unsplash';
import { buildOpenApiSpec } from '../lib/server/openapi';

test('validates package image type, size, and accessible alt text', () => {
  const valid = {
    alt: 'A green hillside above the clouds',
    mimeType: 'image/webp',
    bytes: MAX_PACKAGE_IMAGE_BYTES,
  };
  assert.equal(packageImageUploadSchema.safeParse(valid).success, true);
  assert.equal(
    packageImageUploadSchema.safeParse({ ...valid, bytes: MAX_PACKAGE_IMAGE_BYTES + 1 }).success,
    false,
  );
  assert.equal(
    packageImageUploadSchema.safeParse({ ...valid, mimeType: 'image/svg+xml' }).success,
    false,
  );
  assert.equal(
    packageImageUploadSchema.safeParse({ ...valid, alt: 'Hi' }).success,
    false,
  );
  assert.equal(packageImageAltUpdateSchema.safeParse({ alt: 'A clear cover photo description' }).success, true);
  assert.equal(packageImageAltUpdateSchema.safeParse({ alt: 'Hi' }).success, false);
  assert.equal(packageImageAltUpdateSchema.safeParse({ alt: 'x'.repeat(161) }).success, false);
});

test('creates stable Cloudinary signatures independent of parameter order', () => {
  const first = signCloudinaryUpload({ timestamp: 123, public_id: 'tour/image' }, 'test-secret');
  const second = signCloudinaryUpload({ public_id: 'tour/image', timestamp: 123 }, 'test-secret');
  assert.equal(first, second);
  assert.match(first, /^[a-f\d]{40}$/);
  assert.notEqual(first, signCloudinaryUpload({ timestamp: 123, public_id: 'tour/image' }, 'other-secret'));
});

test('documents Cloudinary image upload and removes the Unsplash upload routes', () => {
  const paths = buildOpenApiSpec().paths as Record<string, {
    post?: {
      operationId?: string;
      requestBody?: { content?: Record<string, unknown> };
    };
    patch?: { operationId?: string };
    get?: { operationId?: string };
  }>;
  const upload = paths['/admin/media']?.post;

  assert.equal(upload?.operationId, 'uploadPackageMedia');
  assert.ok(upload?.requestBody?.content?.['multipart/form-data']);
  assert.equal(paths['/admin/media/{mediaId}']?.patch?.operationId, 'updatePackageMediaAltText');
  assert.equal(paths['/admin/media/unsplash'], undefined);
});

test('keeps previously saved Unsplash image URLs and validates their attribution', () => {
  const resized = resizeLegacyUnsplashImageUrl(
    'https://images.unsplash.com/photo-123?ixid=raw-view-token',
    900,
  );
  assert.equal(new URL(resized!).searchParams.get('ixid'), 'raw-view-token');
  assert.equal(new URL(resized!).searchParams.get('w'), '900');
  assert.equal(
    resizeLegacyUnsplashImageUrl('https://images.unsplash.com.attacker.example/photo.jpg', 900),
    null,
  );
  assert.equal(
    legacyUnsplashAttribution({
      attribution: 'Someone',
      photographerUrl: 'https://attacker.example/profile',
      sourceUrl: 'https://unsplash.com/?utm_source=tour_ostad&utm_medium=referral',
    }),
    undefined,
  );
});
