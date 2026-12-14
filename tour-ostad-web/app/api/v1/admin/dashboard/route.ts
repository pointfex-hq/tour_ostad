import { workspaceAccess } from '@/lib/server/workspace-access';
import { getDatabase } from '@/lib/db/get-database';
import { ApiError, ok, fail, correlationId } from '@/lib/server/api-envelope';
import { ObjectId } from 'mongodb';
export async function GET(request: Request) {
  try {
    workspaceAccess(request, 'admin');
    const db = await getDatabase();
    const months = Number(new URL(request.url).searchParams.get('months') || 3);
    if (![1, 3, 6, 12].includes(months))
      throw new ApiError('VALIDATION_ERROR', 'Unknown period.');
    const now = new Date();
    const local = new Date(+now + 6 * 3600000);
    const boundary = (offset: number) =>
      new Date(
        Date.UTC(local.getUTCFullYear(), local.getUTCMonth() + offset, 1, -6),
      );
    const start = boundary(1 - months),
      previous = boundary(1 - months * 2);
    const [
      groups,
      revenue,
      departures,
      paymentReviews,
      incidents,
      tasks,
      drafts,
    ] = await Promise.all([
      db
        .collection('bookings')
        .aggregate([
          { $match: { createdAt: { $gte: previous, $lte: now } } },
          {
            $group: {
              _id: {
                $dateToString: {
                  date: '$createdAt',
                  timezone: 'Asia/Dhaka',
                  format: '%Y-%m',
                },
              },
              count: { $sum: 1 },
            },
          },
        ])
        .toArray(),
      db
        .collection('payments')
        .aggregate([
          {
            $match: {
              status: 'Verified',
              verifiedAt: { $gte: previous, $lte: now },
            },
          },
          {
            $group: {
              _id: { $gte: ['$verifiedAt', start] },
              amount: { $sum: '$amount.amount' },
            },
          },
        ])
        .toArray(),
      db
        .collection('departures')
        .aggregate([
          {
            $match: {
              startDate: { $gte: now },
              status: { $in: ['Scheduled', 'Published'] },
            },
          },
          { $sort: { startDate: 1 } },
          {
            $lookup: {
              from: 'packages',
              localField: 'packageId',
              foreignField: '_id',
              as: 'pkg',
            },
          },
          { $unwind: '$pkg' },
          {
            $lookup: {
              from: 'mediaAssets',
              localField: 'pkg.coverMediaId',
              foreignField: '_id',
              as: 'media',
            },
          },
        ])
        .toArray(),
      db
        .collection('payments')
        .countDocuments({ status: 'PendingVerification' }),
      db
        .collection('incidents')
        .find(
          { status: { $nin: ['Resolved', 'Closed'] } },
          { projection: { title: 1, severity: 1, status: 1, details: 1 } },
        )
        .toArray(),
      db
        .collection('tasks')
        .find(
          {
            priority: { $in: ['High', 'Critical'] },
            status: { $nin: ['Done', 'Completed', 'Closed'] },
          },
          { projection: { title: 1, priority: 1, status: 1 } },
        )
        .toArray(),
      db.collection('packages').countDocuments({ status: 'Draft' }),
    ]);
    const periods = Array.from({ length: months * 2 }, (_, i) => {
      const date = new Date(+boundary(1 - months * 2 + i) + 21600000);
      const label = date.toISOString().slice(0, 7);
      return { label, count: groups.find((g) => g._id === label)?.count || 0 };
    });
    const series = periods.slice(months);
    const bookings = series.reduce((sum, item) => sum + item.count, 0);
    const last = periods
      .slice(0, months)
      .reduce((sum, item) => sum + item.count, 0);
    const amount = (current: boolean) =>
      Number(revenue.find((r) => r._id === current)?.amount || 0);
    const trend = (a: number, b: number) =>
      b ? Math.round(((a - b) * 100) / b) : undefined;
    return ok({
      bookings,
      series,
      revenue: amount(true),
      trends: {
        Bookings: trend(bookings, last),
        'Revenue (BDT)': trend(amount(true), amount(false)),
      },
      paymentReviews,
      openIncidents: incidents.length,
      incidents,
      tasks,
      drafts,
      departures: departures.map((d) => ({
        id: d._id,
        title: d.pkg.title,
        date: d.startDate.toLocaleDateString('en-GB', {
          timeZone: 'Asia/Dhaka',
        }),
        status: d.status,
        travellers: d.confirmedSeats,
        image:
          d.media[0]?.secureUrl ||
          (
            {
              'sajek-slow-high': '/assets/sajek-card.png',
              'saint-martin-blue': '/assets/saint-martin-card.png',
            } as Record<string, string>
          )[d.pkg.slug] ||
          '/assets/Logo.png',
      })),
    });
  } catch (e) {
    return fail(e, correlationId(request));
  }
}
export async function PATCH(request: Request) {
  try {
    workspaceAccess(request, 'admin');
    const { id, kind } = await request.json();
    if (!ObjectId.isValid(id) || !['tasks', 'incidents'].includes(kind))
      throw new ApiError('VALIDATION_ERROR', 'Invalid item.');
    const db = await getDatabase();
    const updated = await db.collection(kind).updateOne(
      { _id: new ObjectId(id) },
      {
        $set: {
          status: kind === 'tasks' ? 'Completed' : 'Resolved',
          updatedAt: new Date(),
        },
      },
    );
    if (!updated.matchedCount)
      throw new ApiError('NOT_FOUND', 'Item unavailable.');
    return ok({ id });
  } catch (e) {
    return fail(e, correlationId(request));
  }
}
