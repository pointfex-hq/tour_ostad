'use client';

import { useEffect, useMemo, useState } from 'react';
import { AdminShell } from '@/components/admin-shell';
import { StyledDropdown } from '@/components/styled-dropdown';
import { useLanguage } from '@/components/language-provider';
import { apiFetch, type ApiError } from '@/lib/api-client';

type ReportStats = {
  updatedAt: string;
  period: { months: number };
  kpis: {
    bookings: number;
    verifiedReceipts: number;
    processedRefunds: number;
    netRevenue: number;
  };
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
    travellers: number;
    capacity: number;
  }>;
};

const periods = ['Last 1 month', 'Last 3 months', 'Last 6 months', 'Last 12 months'];

export function LiveAdminReports() {
  const { t, formatNumber, localizeDigits } = useLanguage();
  const [period, setPeriod] = useState('Last 3 months');
  const [stats, setStats] = useState<ReportStats | null>(null);
  const [error, setError] = useState('');
  const [loading, setLoading] = useState(true);
  const months = Number(period.match(/\d+/)?.[0] ?? 3);

  useEffect(() => {
    let active = true;
    setLoading(true);
    setError('');
    void apiFetch<ReportStats>(`/admin/dashboard?months=${months}`, { forceLive: true })
      .then((result) => {
        if (active) setStats(result);
      })
      .catch((cause: ApiError) => {
        if (active) setError(cause?.error?.message ?? 'Could not load database reports.');
      })
      .finally(() => {
        if (active) setLoading(false);
      });
    return () => {
      active = false;
    };
  }, [months]);

  const occupancy = useMemo(() => {
    const capacity = stats?.departures.reduce((sum, item) => sum + item.capacity, 0) ?? 0;
    const travellers = stats?.departures.reduce((sum, item) => sum + item.travellers, 0) ?? 0;
    return { capacity, travellers, percent: capacity ? Math.round((travellers / capacity) * 100) : 0 };
  }, [stats]);

  function exportCsv() {
    if (!stats) return;
    const rows = [
      ['Metric', 'Value', 'Period'],
      ['Verified receipts (BDT)', String(stats.kpis.verifiedReceipts), period],
      ['Processed refunds (BDT)', String(stats.kpis.processedRefunds), period],
      ['Net revenue (BDT)', String(stats.kpis.netRevenue), period],
      ['Bookings', String(stats.kpis.bookings), period],
      ['Upcoming departure seat occupancy (%)', String(occupancy.percent), period],
      ...stats.revenueSeries.map((month) => [
        `${month.label} verified receipts (BDT)`,
        String(month.verifiedReceipts),
        period,
      ]),
    ];
    const csv = rows.map((row) => row.map((field) => `"${field.replaceAll('"', '""')}"`).join(',')).join('\n');
    const url = URL.createObjectURL(new Blob([csv], { type: 'text/csv;charset=utf-8;' }));
    const anchor = document.createElement('a');
    anchor.href = url;
    anchor.download = `tour-ostad-report-${months}-months.csv`;
    anchor.click();
    URL.revokeObjectURL(url);
  }

  return (
    <AdminShell
      eyebrow="Financial & Performance Insights"
      title="Reports & exports"
      subtitle="Verified payments, processed refunds, bookings, and upcoming departure capacity from MongoDB."
      heroAction={
        <button type="button" className="admin-hero-cta" disabled={!stats} onClick={exportCsv}>
          {t('↓ Export CSV report')}
        </button>
      }
    >
      {loading && <p role="status">{t('Loading reports…')}</p>}
      {error && <p className="admin-toast is-error" role="alert">{error}</p>}
      {stats && (
        <>
          <div className="admin-kpi-grid">
            <div className="admin-kpi-card">
              <div className="admin-kpi-top"><span>{t('Verified receipts')}</span><span className="admin-kpi-icon tone-teal">৳</span></div>
              <strong>৳ {formatNumber(stats.kpis.verifiedReceipts)}</strong>
              <small>{t('Database verified payments')}</small>
            </div>
            <div className="admin-kpi-card">
              <div className="admin-kpi-top"><span>{t('Net revenue')}</span><span className="admin-kpi-icon tone-mint">↗</span></div>
              <strong>৳ {formatNumber(stats.kpis.netRevenue)}</strong>
              <small>− ৳ {formatNumber(stats.kpis.processedRefunds)} {t('processed refunds')}</small>
            </div>
            <div className="admin-kpi-card">
              <div className="admin-kpi-top"><span>{t('Bookings')}</span><span className="admin-kpi-icon tone-sky">▤</span></div>
              <strong>{localizeDigits(stats.kpis.bookings)}</strong>
              <small>{t('In selected period')}</small>
            </div>
            <div className="admin-kpi-card">
              <div className="admin-kpi-top"><span>{t('Upcoming seat occupancy')}</span><span className="admin-kpi-icon tone-amber">✦</span></div>
              <strong>{localizeDigits(occupancy.percent)}%</strong>
              <small>{localizeDigits(occupancy.travellers)}/{localizeDigits(occupancy.capacity)} {t('confirmed seats')}</small>
            </div>
          </div>
          <section className="admin-card">
            <div className="admin-toolbar">
              <div className="admin-dropdown-field" style={{ width: 240 }}>
                <StyledDropdown label="Reporting period" value={period} onChange={setPeriod} options={periods} />
              </div>
              <button type="button" className="soft-button" onClick={exportCsv}>{t('↓ Download CSV')}</button>
            </div>
            <p className="admin-section-note">{t('Updated')} {new Date(stats.updatedAt).toLocaleString()}</p>
            <div className="admin-card-head">
              <div><div className="admin-card-eyebrow">{t('Period totals')}</div><h2>{t('Verified revenue by month')}</h2></div>
            </div>
            <div className="admin-chart-list">
              {stats.revenueSeries.map((month) => {
                const peak = Math.max(1, ...stats.revenueSeries.map((entry) => entry.verifiedReceipts));
                return (
                  <div className="admin-chart-row" key={month.label}>
                    <span>{month.label}</span>
                    <div className="admin-chart-track"><span style={{ width: `${Math.round((month.verifiedReceipts / peak) * 100)}%` }} /></div>
                    <b>৳ {formatNumber(month.verifiedReceipts)}</b>
                  </div>
                );
              })}
            </div>
          </section>
          <section className="admin-card">
            <div className="admin-card-head"><div><div className="admin-card-eyebrow">{t('Upcoming')}</div><h2>{t('Departure seat utilization')}</h2></div></div>
            {stats.departures.length === 0
              ? <p>{t('No upcoming departures to report.')}</p>
              : <div className="admin-table-wrap">
                  <table className="admin-table">
                    <thead><tr><th>{t('Tour')}</th><th>{t('Date')}</th><th>{t('Confirmed seats')}</th><th>{t('Occupancy')}</th></tr></thead>
                    <tbody>{stats.departures.map((departure) => {
                      const percent = departure.capacity ? Math.round((departure.travellers / departure.capacity) * 100) : 0;
                      return <tr key={departure.id}><td><b>{departure.title}</b></td><td>{departure.date}</td><td>{localizeDigits(departure.travellers)}/{localizeDigits(departure.capacity)}</td><td>{localizeDigits(percent)}%</td></tr>;
                    })}</tbody>
                  </table>
                </div>}
          </section>
        </>
      )}
    </AdminShell>
  );
}
