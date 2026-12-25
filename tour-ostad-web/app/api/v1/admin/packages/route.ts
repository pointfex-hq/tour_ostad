import { recordAudit } from '@/lib/server/audit';
import { ObjectId } from 'mongodb';
import { COLLECTIONS as C } from '@/lib/db/collection-names';
import { departureDocument, priceDocuments } from '@/lib/departures/departure-repository';
import {
  insertInitialItinerary,
  insertItineraryCheckpoints,
} from '@/lib/itinerary/itinerary-repository';
import { ApiError } from '@/lib/server/api-envelope';
import { parseJsonBody } from '@/lib/server/validate';
import { adminPackageOptions, runAdminPackageRoute } from '@/lib/packages/admin-package-route';
import { createPackage, listAdminPackages } from '@/lib/packages/package-repository';
import { adminPackageListQuerySchema, packageCreationSchema } from '@/lib/packages/package-validation';

export const runtime = 'nodejs';
export const dynamic = 'force-dynamic';

export async function GET(request: Request) {
  return runAdminPackageRoute(request, 'admin-packages-list', async ({ db }) => {
    const parsed = adminPackageListQuerySchema.safeParse(
      Object.fromEntries(new URL(request.url).searchParams),
    );
    if (!parsed.success) {
      throw new ApiError(
        'VALIDATION_ERROR',
        'Invalid package filters.',
        Object.fromEntries(parsed.error.issues.map((issue) => [issue.path.join('.') || 'query', issue.message])),
      );
    }
    const result = await listAdminPackages(db, parsed.data);
    return {
      data: result.packages,
      meta: {
        page: result.page,
        pageSize: result.pageSize,
        total: result.total,
        totalPages: result.totalPages,
      },
    };
  });
}

export async function POST(request: Request) {
  return runAdminPackageRoute(request, 'admin-packages-create', async ({ db, actor, correlation }) => {
    const input = await parseJsonBody(request, packageCreationSchema);
    const result = await db.client.withSession(session => session.withTransaction(async () => {
      const media = [...new Set([input.coverMediaId, ...input.galleryMediaIds].filter((v): v is string => Boolean(v)))];
      if (media.length) {
        const count = await db.collection(C.mediaAssets).countDocuments({ _id: { $in: media.map(v => new ObjectId(v)) },
          status: 'Approved', ownerUserId: new ObjectId(actor.id), resourceType: 'image',
          provider: 'Cloudinary',
          visibility: 'Public' }, { session });
        if (count !== media.length) throw new ApiError('VALIDATION_ERROR', 'Use approved package images owned by your account.');
      }
      const now = new Date();
      const created = await createPackage(db, input, now, session);
      await insertInitialItinerary(db, new ObjectId(created.id), input.itinerary, now, session);
      let departureId: string | undefined;
      if (input.departure) {
        const row = departureDocument(new ObjectId(created.id), input.departure, now);
        await db.collection(C.departures).insertOne(row, { session });
        await db.collection(C.priceTiers).insertMany(priceDocuments(row._id, input.departure.prices, now), { session });
        await insertItineraryCheckpoints(db, {
          packageId: new ObjectId(created.id),
          departureId: row._id,
          actorId: new ObjectId(actor.id),
          meetingPoint: input.departure.meetingPoint,
          days: input.itinerary,
          now,
          session,
        });
        departureId = row._id.toHexString();
      }
      await recordAudit({ actorId: actor.id, actorType: 'staff', actorRole: actor.role, action: 'package.created',
        targetType: 'package', targetId: created.id, outcome: 'success', correlationId: correlation,
        detail: { slug: created.slug, departureId } }, { db, session });
      return { ...created, ...(departureId && { departureId }) };
    }));
    return { data: result };
  });
}

export function OPTIONS(request: Request) {
  return adminPackageOptions(request);
}
