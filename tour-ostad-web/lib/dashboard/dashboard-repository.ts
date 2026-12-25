import { Decimal128, Long, type Db, type Document } from 'mongodb';
import { COLLECTIONS as C } from '../db/collection-names';
import type { DashboardQuery } from './dashboard-validation';

const DHAKA_OFFSET_MS = 6 * 60 * 60 * 1000;
const UPCOMING_WINDOW_MS = 7 * 24 * 60 * 60 * 1000;
const DASHBOARD_LIST_LIMIT = 10;

type MonthlyCount = { _id: string; count: unknown };
type MonthlyAmount = { _id: string; amount: unknown };

function exact(value: unknown): number {
  if (value === undefined || value === null) return 0;
  if (value instanceof Long) return value.toNumber();
  if (value instanceof Decimal128) return Number(value.toString());
  if (typeof value === 'number' && Number.isFinite(value)) return value;
  throw new Error('Dashboard aggregate contains an invalid numeric value.');
}

function dhakaMonthBoundary(now: Date, monthOffset: number): Date {
  const local = new Date(now.getTime() + DHAKA_OFFSET_MS);
  return new Date(Date.UTC(local.getUTCFullYear(), local.getUTCMonth() + monthOffset, 1, -6));
}

function monthKey(boundary: Date): string {
  return new Date(boundary.getTime() + DHAKA_OFFSET_MS).toISOString().slice(0, 7);
}

function trend(current: number, previous: number): number | undefined {
  if (previous === 0) return undefined;
  return Math.round(((current - previous) * 100) / previous);
}

function amountFor(rows: MonthlyAmount[], label: string): number {
  return exact(rows.find(row => row._id === label)?.amount);
}

function countFor(rows: MonthlyCount[], label: string): number {
  return exact(rows.find(row => row._id === label)?.count);
}

function imageFor(departure: Document): string {
  const media = Array.isArray(departure.media) ? departure.media[0] as Document | undefined : undefined;
  if (typeof media?.secureUrl === 'string' && media.secureUrl) return media.secureUrl;
  const slug = (departure.pkg as Document | undefined)?.slug;
  return ({
    'sajek-slow-high': '/assets/sajek-card.png',
    'saint-martin-blue': '/assets/saint-martin-card.png',
  } as Record<string, string>)[String(slug)] ?? '/assets/Logo.png';
}

export async function getDashboardStats(
  db: Db,
  query: DashboardQuery,
  now = new Date(),
) {
  const currentStart = dhakaMonthBoundary(now, 1 - query.months);
  const comparisonStart = dhakaMonthBoundary(now, 1 - query.months * 2);
  const upcomingEnd = new Date(now.getTime() + UPCOMING_WINDOW_MS);
  const upcomingFilter = {
    startDate: { $gte: now, $lt: upcomingEnd },
    status: { $in: ['Published', 'Scheduled'] },
  };

  const [
    bookingRows,
    paymentRows,
    refundRows,
    upcomingCount,
    departureRows,
    paymentReviews,
    cancellationRequests,
    openIncidents,
    blockedTasks,
    drafts,
    incidentRows,
    taskRows,
  ] = await Promise.all([
    db.collection(C.bookings).aggregate<MonthlyCount>([
      { $match: { createdAt: { $gte: comparisonStart, $lte: now } } },
      {
        $group: {
          _id: { $dateToString: { date: '$createdAt', timezone: 'Asia/Dhaka', format: '%Y-%m' } },
          count: { $sum: 1 },
        },
      },
    ]).toArray(),
    db.collection(C.payments).aggregate<MonthlyAmount>([
      {
        $match: {
          status: 'Verified',
          verifiedAt: { $gte: comparisonStart, $lte: now },
          'amount.currency': 'BDT',
        },
      },
      {
        $group: {
          _id: { $dateToString: { date: '$verifiedAt', timezone: 'Asia/Dhaka', format: '%Y-%m' } },
          amount: { $sum: '$amount.amount' },
        },
      },
    ]).toArray(),
    db.collection(C.refunds).aggregate<MonthlyAmount>([
      {
        $match: {
          status: 'Processed',
          processedAt: { $gte: comparisonStart, $lte: now },
          'amount.currency': 'BDT',
        },
      },
      {
        $group: {
          _id: { $dateToString: { date: '$processedAt', timezone: 'Asia/Dhaka', format: '%Y-%m' } },
          amount: { $sum: '$amount.amount' },
        },
      },
    ]).toArray(),
    db.collection(C.departures).countDocuments(upcomingFilter),
    db.collection(C.departures).aggregate([
      { $match: upcomingFilter },
      { $sort: { startDate: 1 } },
      { $limit: DASHBOARD_LIST_LIMIT },
      { $lookup: { from: C.packages, localField: 'packageId', foreignField: '_id', as: 'pkg' } },
      { $unwind: '$pkg' },
      { $lookup: { from: C.mediaAssets, localField: 'pkg.coverMediaId', foreignField: '_id', as: 'media' } },
    ]).toArray(),
    db.collection(C.payments).countDocuments({ status: 'PendingVerification' }),
    db.collection(C.cancellationRequests).countDocuments({ status: 'Pending' }),
    db.collection(C.incidents).countDocuments({ status: { $in: ['Open', 'Escalated'] } }),
    db.collection(C.tasks).countDocuments({ status: 'Blocked' }),
    db.collection(C.packages).countDocuments({ status: 'Draft' }),
    db.collection(C.incidents)
      .find(
        { status: { $in: ['Open', 'Escalated'] } },
        { projection: { category: 1, description: 1, severity: 1, status: 1, createdAt: 1 } },
      )
      .sort({ createdAt: -1 })
      .limit(DASHBOARD_LIST_LIMIT)
      .toArray(),
    db.collection(C.tasks)
      .find(
        { status: 'Blocked' },
        { projection: { title: 1, description: 1, blockedReason: 1, priority: 1, status: 1, dueAt: 1 } },
      )
      .sort({ dueAt: 1 })
      .limit(DASHBOARD_LIST_LIMIT)
      .toArray(),
  ]);

  const allLabels = Array.from({ length: query.months * 2 }, (_, index) =>
    monthKey(dhakaMonthBoundary(now, 1 - query.months * 2 + index)),
  );
  const currentLabels = allLabels.slice(query.months);
  const previousLabels = allLabels.slice(0, query.months);
  const series = currentLabels.map(label => ({ label, count: countFor(bookingRows, label) }));
  const revenueSeries = currentLabels.map(label => {
    const verifiedReceipts = amountFor(paymentRows, label);
    const processedRefunds = amountFor(refundRows, label);
    return { label, verifiedReceipts, processedRefunds, netRevenue: verifiedReceipts - processedRefunds };
  });

  const bookings = series.reduce((sum, row) => sum + row.count, 0);
  const previousBookings = previousLabels.reduce((sum, label) => sum + countFor(bookingRows, label), 0);
  const verifiedReceipts = revenueSeries.reduce((sum, row) => sum + row.verifiedReceipts, 0);
  const processedRefunds = revenueSeries.reduce((sum, row) => sum + row.processedRefunds, 0);
  const revenue = verifiedReceipts - processedRefunds;
  const previousVerified = previousLabels.reduce((sum, label) => sum + amountFor(paymentRows, label), 0);
  const previousRefunds = previousLabels.reduce((sum, label) => sum + amountFor(refundRows, label), 0);
  const departureList = departureRows.map(departure => {
    const pkg = departure.pkg as Document;
    const capacity = exact(departure.capacity);
    const confirmedSeats = exact(departure.confirmedSeats);
    return {
      id: String(departure._id),
      title: String(pkg.title),
      image: imageFor(departure),
      date: (departure.startDate as Date).toLocaleDateString('en-GB', { timeZone: 'Asia/Dhaka' }),
      startDate: (departure.startDate as Date).toISOString(),
      endDate: (departure.endDate as Date).toISOString(),
      status: String(departure.status),
      travellers: confirmedSeats,
      capacity,
      remainingSeats: Math.max(0, capacity - confirmedSeats),
    };
  });

  const kpis = {
    bookings,
    verifiedReceipts,
    processedRefunds,
    netRevenue: revenue,
    paymentReviews,
    cancellationRequests,
    upcomingDepartures: upcomingCount,
    openIncidents,
    blockedTasks,
    drafts,
  };

  return {
    updatedAt: now.toISOString(),
    period: {
      months: query.months,
      start: currentStart.toISOString(),
      end: now.toISOString(),
      comparisonStart: comparisonStart.toISOString(),
      timezone: 'Asia/Dhaka' as const,
      currency: 'BDT' as const,
    },
    kpis,
    bookings,
    revenue,
    series,
    revenueSeries,
    trends: {
      ...(trend(bookings, previousBookings) !== undefined
        ? { Bookings: trend(bookings, previousBookings) }
        : {}),
      ...(trend(revenue, previousVerified - previousRefunds) !== undefined
        ? { 'Revenue (BDT)': trend(revenue, previousVerified - previousRefunds) }
        : {}),
    },
    paymentReviews,
    cancellationRequests,
    openIncidents,
    blockedTasks,
    drafts,
    incidents: incidentRows.map(incident => ({
      _id: String(incident._id),
      title: String(incident.category),
      details: String(incident.description),
      severity: String(incident.severity),
      status: String(incident.status),
    })),
    tasks: taskRows.map(task => ({
      _id: String(task._id),
      title: String(task.title),
      details: String(task.blockedReason ?? task.description ?? ''),
      priority: String(task.priority),
      status: String(task.status),
    })),
    departures: departureList,
  };
}
