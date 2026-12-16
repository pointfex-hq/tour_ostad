import { randomUUID } from 'node:crypto';
import { ObjectId } from 'mongodb';
import { COLLECTIONS } from '@/lib/db/collection-names';
import {
  MAX_PACKAGE_IMAGE_BYTES,
  packageImageUploadSchema,
  signCloudinaryUpload,
} from '@/lib/media/cloudinary';
import { recordAudit } from '@/lib/server/audit';
import { ApiError } from '@/lib/server/api-envelope';
import { getEnv } from '@/lib/server/env';
import { adminPackageOptions, runAdminPackageRoute } from '@/lib/packages/admin-package-route';

export const runtime = 'nodejs';
export const dynamic = 'force-dynamic';

const MAX_MULTIPART_BYTES = MAX_PACKAGE_IMAGE_BYTES + 64 * 1024;

export async function POST(request: Request) {
  return runAdminPackageRoute(request, 'admin-media-upload', async ({ db, actor, correlation }) => {
    const requestLength = Number(request.headers.get('content-length') ?? 0);
    if (requestLength > MAX_MULTIPART_BYTES) {
      throw new ApiError('VALIDATION_ERROR', 'Image must be 5 MB or smaller.', {
        file: 'Choose an image no larger than 5 MB.',
      });
    }

    let form: FormData;
    try {
      form = await request.formData();
    } catch {
      throw new ApiError('VALIDATION_ERROR', 'Choose an image file to upload.', {
        file: 'The upload form was invalid.',
      });
    }

    const file = form.get('file');
    if (!(file instanceof File)) {
      throw new ApiError('VALIDATION_ERROR', 'Choose an image file to upload.', {
        file: 'An image file is required.',
      });
    }
    if (file.size < 1 || file.size > MAX_PACKAGE_IMAGE_BYTES) {
      throw new ApiError('VALIDATION_ERROR', 'Image must be 5 MB or smaller.', {
        file: 'Choose an image no larger than 5 MB.',
      });
    }
    const uploadInput = packageImageUploadSchema.safeParse({
      alt: form.get('alt'),
      mimeType: file.type,
      bytes: file.size,
    });
    if (!uploadInput.success) {
      const fields: Record<string, string> = {};
      for (const issue of uploadInput.error.issues) {
        const field = issue.path[0] === 'mimeType' || issue.path[0] === 'bytes'
          ? 'file'
          : String(issue.path[0] ?? 'alt');
        fields[field] = issue.message;
      }
      throw new ApiError('VALIDATION_ERROR', 'Image or alt text is invalid.', fields);
    }

    const env = getEnv();
    if (!env.cloudinaryCloudName || !env.cloudinaryApiKey || !env.cloudinaryApiSecret) {
      const missingCloudinaryVariables = [
        env.cloudinaryCloudName ? null : 'CLOUDINARY_CLOUD_NAME',
        env.cloudinaryApiKey ? null : 'CLOUDINARY_API_KEY',
        env.cloudinaryApiSecret ? null : 'CLOUDINARY_API_SECRET',
      ].filter((name): name is string => name !== null);
      throw new ApiError(
        'SERVICE_ERROR',
        `Image uploads are not configured. Missing server setting(s): ${missingCloudinaryVariables.join(', ')}.`,
      );
    }

    const timestamp = Math.floor(Date.now() / 1000);
    const publicId = `tour-ostad/packages/${actor.id}/${randomUUID()}`;
    const parameters = { public_id: publicId, timestamp };
    const uploadForm = new FormData();
    uploadForm.set('file', file, file.name);
    uploadForm.set('api_key', env.cloudinaryApiKey);
    uploadForm.set('public_id', publicId);
    uploadForm.set('timestamp', String(timestamp));
    uploadForm.set('signature', signCloudinaryUpload(parameters, env.cloudinaryApiSecret));

    let uploadResponse: Response;
    try {
      uploadResponse = await fetch(
        `https://api.cloudinary.com/v1_1/${encodeURIComponent(env.cloudinaryCloudName)}/image/upload`,
        { method: 'POST', body: uploadForm },
      );
    } catch {
      throw new ApiError('SERVICE_ERROR', 'Could not reach image storage. Try again shortly.');
    }

    let uploaded: unknown;
    try {
      uploaded = await uploadResponse.json();
    } catch {
      throw new ApiError('SERVICE_ERROR', 'Image storage returned an invalid response.');
    }
    if (!uploadResponse.ok || !uploaded || typeof uploaded !== 'object') {
      throw new ApiError('SERVICE_ERROR', 'Image upload failed. Check the image and try again.');
    }

    const result = uploaded as Record<string, unknown>;
    const secureUrl = result.secure_url;
    const bytes = result.bytes;
    const width = result.width;
    const height = result.height;
    const uploadedPublicId = result.public_id;
    const expectedUrlPrefix = `https://res.cloudinary.com/${env.cloudinaryCloudName}/image/upload/`;
    if (
      typeof secureUrl !== 'string' ||
      !secureUrl.startsWith(expectedUrlPrefix) ||
      uploadedPublicId !== publicId ||
      typeof bytes !== 'number' ||
      bytes !== file.size ||
      typeof width !== 'number' ||
      width < 1 ||
      typeof height !== 'number' ||
      height < 1
    ) {
      throw new ApiError('SERVICE_ERROR', 'Image storage returned incomplete image details.');
    }

    const now = new Date();
    const session = db.client.startSession();
    let mediaId: ObjectId | undefined;
    try {
      await session.withTransaction(async () => {
        const saved = await db.collection(COLLECTIONS.mediaAssets).insertOne({
          ownerUserId: new ObjectId(actor.id),
          provider: 'Cloudinary',
          publicId,
          resourceType: 'image',
          visibility: 'Public',
          mimeType: uploadInput.data.mimeType,
          bytes,
          width,
          height,
          alt: uploadInput.data.alt,
          status: 'Approved',
          createdAt: now,
          updatedAt: now,
        }, { session });
        mediaId = saved.insertedId;

        await recordAudit({
          actorId: actor.id,
          actorType: 'staff',
          actorRole: actor.role,
          action: 'package.media.uploaded',
          targetType: 'mediaAsset',
          targetId: saved.insertedId.toHexString(),
          outcome: 'success',
          correlationId: correlation,
        }, { db, session });
      });
    } finally {
      await session.endSession();
    }
    if (!mediaId) throw new ApiError('SERVICE_ERROR', 'Image metadata could not be saved.');

    return {
      data: {
        id: mediaId.toHexString(),
        url: secureUrl,
        alt: uploadInput.data.alt,
        width,
        height,
        bytes,
      },
    };
  });
}

export function OPTIONS(request: Request) {
  return adminPackageOptions(request);
}
