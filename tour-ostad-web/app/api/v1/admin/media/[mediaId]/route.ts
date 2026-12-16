import { ObjectId } from 'mongodb';
import { COLLECTIONS } from '@/lib/db/collection-names';
import { optimizedMediaUrl } from '@/lib/catalog/catalog-repository';
import { packageImageAltUpdateSchema } from '@/lib/media/cloudinary';
import { adminPackageOptions, runAdminPackageRoute } from '@/lib/packages/admin-package-route';
import { ApiError } from '@/lib/server/api-envelope';
import { recordAudit } from '@/lib/server/audit';
import { parseJsonBody } from '@/lib/server/validate';

export const runtime = 'nodejs';
export const dynamic = 'force-dynamic';

type Context = { params: Promise<{ mediaId: string }> };

export async function PATCH(request: Request, context: Context) {
  return runAdminPackageRoute(request, 'admin-media-update', async ({ db, actor, correlation }) => {
    const { mediaId } = await context.params;
    if (!/^[a-f\d]{24}$/i.test(mediaId)) throw new ApiError('NOT_FOUND', 'Image not found.');
    const input = await parseJsonBody(request, packageImageAltUpdateSchema);
    const id = new ObjectId(mediaId);
    const media = await db.collection(COLLECTIONS.mediaAssets).findOne({
      _id: id,
      status: 'Approved',
      visibility: 'Public',
    });
    if (!media) throw new ApiError('NOT_FOUND', 'Approved image not found.');

    const isOwner = media.ownerUserId instanceof ObjectId &&
      media.ownerUserId.toHexString() === actor.id;
    if (!isOwner) {
      const attachedPackage = await db.collection(COLLECTIONS.packages).findOne({
        $or: [{ coverMediaId: id }, { galleryMediaIds: id }],
      }, { projection: { _id: 1 } });
      if (!attachedPackage) throw new ApiError('FORBIDDEN', 'You cannot update this image.');
    }

    await db.collection(COLLECTIONS.mediaAssets).updateOne(
      { _id: id, status: 'Approved', visibility: 'Public' },
      { $set: { alt: input.alt, updatedAt: new Date() } },
    );
    const updated = { ...media, alt: input.alt };
    await recordAudit({
      actorId: actor.id,
      actorType: 'staff',
      actorRole: actor.role,
      action: 'package.media.alt.updated',
      targetType: 'mediaAsset',
      targetId: mediaId,
      outcome: 'success',
      correlationId: correlation,
    });
    return {
      data: {
        id: mediaId,
        url: optimizedMediaUrl(updated) ?? '',
        alt: input.alt,
      },
    };
  });
}

export function OPTIONS(request: Request) {
  return adminPackageOptions(request);
}
