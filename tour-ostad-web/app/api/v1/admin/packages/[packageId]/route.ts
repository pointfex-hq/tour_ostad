import { ObjectId } from 'mongodb';
import { COLLECTIONS } from '@/lib/db/collection-names';
import { listAdminDepartures } from '@/lib/departures/departure-repository';
import { listItineraryDays } from '@/lib/itinerary/itinerary-repository';
import { optimizedMediaUrl } from '@/lib/catalog/catalog-repository';
import { ApiError } from '@/lib/server/api-envelope';
import { recordAudit } from '@/lib/server/audit';
import { parseJsonBody } from '@/lib/server/validate';
import { adminPackageOptions, runAdminPackageRoute } from '@/lib/packages/admin-package-route';
import { getAdminPackage, updatePackage } from '@/lib/packages/package-repository';
import { packageUpdateSchema } from '@/lib/packages/package-validation';

export const runtime = 'nodejs';
export const dynamic = 'force-dynamic';

type Context = { params: Promise<{ packageId: string }> };

export async function GET(request: Request, context: Context) {
  return runAdminPackageRoute(request, 'admin-package-read', async ({ db }) => {
    const { packageId } = await context.params;
    const pkg = await getAdminPackage(db, packageId);
    const [itinerary, departurePages] = await Promise.all([
      listItineraryDays(db, packageId),
      (async () => {
        const pages = [];
        for (let page = 1; ; page += 1) {
          const result = await listAdminDepartures(db, { packageId, page, pageSize: 100 });
          pages.push(...result.departures);
          if (page >= result.totalPages) return pages;
        }
      })(),
    ]);
    const mediaIds = [...new Set([
      ...(pkg.coverMediaId ? [pkg.coverMediaId] : []),
      ...pkg.galleryMediaIds,
    ])];
    const assets = mediaIds.length
      ? await db.collection(COLLECTIONS.mediaAssets).find({
          _id: { $in: mediaIds.map((id) => new ObjectId(id)) },
          status: 'Approved',
          visibility: 'Public',
        }).toArray()
      : [];
    const mediaById = new Map(assets.map((asset) => [
      (asset._id as ObjectId).toHexString(),
      {
        id: (asset._id as ObjectId).toHexString(),
        url: optimizedMediaUrl(asset) ?? '',
        alt: (asset.alt as string | null) ?? pkg.title,
      },
    ]));
    const unavailableMedia = (id: string) => ({
      id,
      url: '',
      alt: 'Image unavailable',
    });

    return {
      data: {
        ...pkg,
        itinerary,
        departures: departurePages,
        coverImage: pkg.coverMediaId
          ? mediaById.get(pkg.coverMediaId) ?? unavailableMedia(pkg.coverMediaId)
          : null,
        galleryImages: pkg.galleryMediaIds.map((id) => mediaById.get(id) ?? unavailableMedia(id)),
      },
    };
  });
}

export async function PATCH(request: Request, context: Context) {
  return runAdminPackageRoute(request, 'admin-package-update', async ({ db, actor, correlation }) => {
    const { packageId } = await context.params;
    const input = await parseJsonBody(request, packageUpdateSchema);
    if (input.coverMediaId !== undefined || input.galleryMediaIds !== undefined) {
      const current = await getAdminPackage(db, packageId);
      const selectedMediaIds = [...new Set([
        input.coverMediaId !== undefined ? input.coverMediaId : current.coverMediaId,
        ...(input.galleryMediaIds ?? current.galleryMediaIds),
      ].filter((id): id is string => Boolean(id)))];
      if (selectedMediaIds.length) {
        const alreadyAttached = new Set([
          ...(current.coverMediaId ? [current.coverMediaId] : []),
          ...current.galleryMediaIds,
        ]);
        const assets = await db.collection(COLLECTIONS.mediaAssets).find({
          _id: { $in: selectedMediaIds.map((id) => new ObjectId(id)) },
          status: 'Approved',
          visibility: 'Public',
          $or: [
            { ownerUserId: new ObjectId(actor.id) },
            { _id: { $in: [...alreadyAttached].map((id) => new ObjectId(id)) } },
          ],
        }, { projection: { _id: 1 } }).toArray();
        if (assets.length !== selectedMediaIds.length) {
          throw new ApiError(
            'VALIDATION_ERROR',
            'Choose approved package images that are available to this account.',
            { galleryMediaIds: 'One or more selected images are unavailable.' },
          );
        }
      }
    }
    const updated = await updatePackage(db, packageId, input);
    await recordAudit({
      actorId: actor.id,
      actorType: 'staff',
      actorRole: actor.role,
      action: 'package.updated',
      targetType: 'package',
      targetId: updated.id,
      outcome: 'success',
      correlationId: correlation,
      detail: { fields: Object.keys(input) },
    });
    return { data: updated };
  });
}

export function OPTIONS(request: Request) {
  return adminPackageOptions(request);
}
