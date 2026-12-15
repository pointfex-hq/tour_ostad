'use client';

import Link from 'next/link';
import { useEffect, useState } from 'react';
import { AdminShell } from '@/components/admin-shell';
import { useLanguage } from '@/components/language-provider';
import { apiFetch, type ApiError } from '@/lib/api-client';

type DashboardStats = {
  updatedAt: string;
  period: { months: number; timezone: string; currency: string };
  kpis: {
    bookings: number;
    verifiedReceipts: number;
    processedRefunds: number;
    netRevenue: number;
    paymentReviews: number;
    cancellationRequests: number;
    upcomingDepartures: number;
    openIncidents: number;
    blockedTasks: number;
    drafts: number;
  };
  series: Array<{ label: string; count: number }>;
  revenueSeries: Array<{
    label: string;
    verifiedReceipts: number;
    processedRefunds: number;
    netRevenue: number;
  }>;
  departures: Array<{
    id: string;
    title: string;
    date: string;
    status: string;
    travellers: number;
    capacity: number;
    remainingSeats: number;
  }>;
  incidents: Array<{ _id: string; title: string; details: string; severity: string; status: string }>;
  tasks: Array<{ _id: string; title: string; details: string; priority: string; status: string }>;
};

function money(value: number, formatNumber: (value: number) => string) {
  return `৳ ${formatNumber(value)}`;
}

export function LiveAdminDashboard() {
  const { t, formatNumber, localizeDigits } = useLanguage();
  const [stats, setStats] = useState<DashboardStats | null>(null);
  const [error, setError] = useState('');
  const [loading, setLoading] = useState(true);

  useEffect(() => {
    let active = true;
    void apiFetch<DashboardStats>('/admin/dashboard?months=6', { forceLive: true })
      .then((result) => {
        if (active) setStats(result);
      })
      .catch((cause: ApiError) => {
        if (active) setError(cause?.error?.message ?? 'Could not load live dashboard data.');
      })
      .finally(() => {
        if (active) setLoading(false);
      });
    return () => {
      active = false;
    };
  }, []);

  return (
    <AdminShell
      eyebrow="Company Executive Command Center"
      title="Admin overview"
      subtitle="Live booking, verified payment, departure, incident, and task data from the database."
      heroAction={
        <Link href="/admin/tours" className="admin-hero-cta">
          {t('Manage tours ↗')}
        </Link>
      }
    >
      {loading && <p role="status">Loading dashboard data…</p>}
      {error && <p className="admin-toast is-error" role="alert">{error}</p>}
      {stats && (
        <>
          <p className="admin-section-note">
            {t('Updated')} {new Date(stats.updatedAt).toLocaleString()} · {t('Last')} {localizeDigits(stats.period.months)} {t('months')}
          </p>
          <div className="admin-kpi-grid">
            <div className="admin-kpi-card">
              <div className="admin-kpi-top"><span>{t('Net verified revenue')}</span><span className="admin-kpi-icon tone-teal">৳</span></div>
              <strong>{money(stats.kpis.netRevenue, formatNumber)}</strong>
              <small>{money(stats.kpis.verifiedReceipts, formatNumber)} {t('receipts')} · {money(stats.kpis.processedRefunds, formatNumber)} {t('refunds')}</small>
            </div>
            <div className="admin-kpi-card">
              <div className="admin-kpi-top"><span>{t('Bookings')}</span><span className="admin-kpi-icon tone-sky">▤</span></div>
              <strong>{localizeDigits(stats.kpis.bookings)}</strong>
              <small>{t('In the selected reporting period')}</small>
            </div>
            <div className="admin-kpi-card">
              <div className="admin-kpi-top"><span>{t('Upcoming departures')}</span><span className="admin-kpi-icon tone-mint">✦</span></div>
              <strong>{localizeDigits(stats.kpis.upcomingDepartures)}</strong>
              <small>{t('Next 7 days')}</small>
            </div>
            <div className="admin-kpi-card">
              <div className="admin-kpi-top"><span>{t('Needs attention')}</span><span className="admin-kpi-icon tone-amber">◌</span></div>
              <strong>{localizeDigits(stats.kpis.paymentReviews + stats.kpis.cancellationRequests + stats.kpis.openIncidents + stats.kpis.blockedTasks)}</strong>
              <small>{localizeDigits(stats.kpis.paymentReviews)} {t('payments')} · {localizeDigits(stats.kpis.openIncidents)} {t('incidents')}</small>
            </div>
          </div>

          <div className="admin-dashboard-grid">
            <section className="admin-card">
              <div className="admin-card-head">
                <div><div className="admin-card-eyebrow">{t('Verified receipts')}</div><h2>{t('Revenue by month')}</h2></div>
                <Link className="text-link" href="/admin/reports">{t('Full reports →')}</Link>
              </div>
              <div className="admin-chart-list">
                {stats.revenueSeries.map((month) => {
                  const peak = Math.max(1, ...stats.revenueSeries.map((entry) => entry.verifiedReceipts));
                  return (
                    <div className="admin-chart-row" key={month.label}>
                      <span>{month.label}</span>
                      <div className="admin-chart-track"><span style={{ width: `${Math.round((month.verifiedReceipts / peak) * 100)}%` }} /></div>
                      <b>{money(month.verifiedReceipts, formatNumber)}</b>
                    </div>
                  );
                })}
              </div>
            </section>

            <section className="admin-card">
              <div className="admin-card-head">
                <div><div className="admin-card-eyebrow">{t('Operations')}</div><h2>{t('Open issues')}</h2></div>
              </div>
              {stats.incidents.length === 0 && stats.tasks.length === 0
                ? <p>{t('No open incidents or blocked tasks.')}</p>
                : <div className="admin-issue-list">
                    {stats.incidents.map((incident) => (
                      <article key={incident._id}>
                        <span className="admin-badge is-cancelled">{incident.severity}</span>
                        <strong>{incident.title}</strong>
                        <p>{incident.details}</p>
                      </article>
                    ))}
                    {stats.tasks.map((task) => (
                      <article key={task._id}>
                        <span className="admin-badge is-amber">{task.priority}</span>
                        <strong>{task.title}</strong>
                        <p>{task.details}</p>
                      </article>
                    ))}
                  </div>}
            </section>
          </div>

          <section className="admin-card">
            <div className="admin-card-head">
              <div><div className="admin-card-eyebrow">{t('Next 7 days')}</div><h2>{t('Upcoming departures')}</h2></div>
              <Link className="text-link" href="/admin/tours">{t('Manage departures →')}</Link>
            </div>
            {stats.departures.length === 0
              ? <p>{t('No departures scheduled in the next 7 days.')}</p>
              : <div className="admin-table-wrap">
                  <table className="admin-table">
                    <thead><tr><th>{t('Tour')}</th><th>{t('Date')}</th><th>{t('Status')}</th><th>{t('Seats')}</th></tr></thead>
                    <tbody>{stats.departures.map((departure) => (
                      <tr key={departure.id}>
                        <td><b>{departure.title}</b></td>
                        <td>{departure.date}</td>
                        <td><span className="admin-badge is-sky">{departure.status}</span></td>
                        <td>{localizeDigits(departure.travellers)}/{localizeDigits(departure.capacity)} · {localizeDigits(departure.remainingSeats)} {t('left')}</td>
                      </tr>
                    ))}</tbody>
                  </table>
                </div>}
          </section>
        </>
      )}
    </AdminShell>
  );
}
