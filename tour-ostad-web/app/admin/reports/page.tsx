'use client';

import { useEffect, useState } from 'react';
import { AdminShell } from '@/components/admin-shell';
import { StyledDropdown } from '@/components/styled-dropdown';
import { useLanguage } from '@/components/language-provider';
import { USE_MOCK_API } from '@/lib/runtime-mode';
import { LiveAdminReports } from '@/components/live-admin-reports';
import {
  DEFAULT_ADMIN_TOURS,
  DEFAULT_BOOKINGS,
  DEFAULT_HISTORY,
  readStore,
  STORE_KEYS,
  type AdminBookingRecord,
  type AdminTourPackage,
  type TourHistoryRecord,
} from '@/lib/admin-store';

export default function AdminReportsPage() {
  return USE_MOCK_API ? <DemoAdminReportsPage /> : <LiveAdminReports />;
}

function DemoAdminReportsPage() {
  const { t, formatNumber, localizeDigits } = useLanguage();
  const [period, setPeriod] = useState('This quarter');
  const [tours, setTours] = useState<AdminTourPackage[]>(DEFAULT_ADMIN_TOURS);
  const [bookings, setBookings] =
    useState<AdminBookingRecord[]>(DEFAULT_BOOKINGS);
  const [history, setHistory] = useState<TourHistoryRecord[]>(DEFAULT_HISTORY);
  const [toast, setToast] = useState('');

  useEffect(() => {
    setTours(readStore(STORE_KEYS.tours, DEFAULT_ADMIN_TOURS));
    setBookings(readStore(STORE_KEYS.bookings, DEFAULT_BOOKINGS));
    setHistory(readStore(STORE_KEYS.history, DEFAULT_HISTORY));
  }, []);

  const grossActive = bookings
    .filter((b) => b.status !== 'Cancelled')
    .reduce((s, b) => s + b.totalBdt, 0);
  const grossHistory = history.reduce((s, h) => s + h.revenueBdt, 0);
  const refunded = bookings
    .filter((b) => b.status === 'Cancelled')
    .reduce((s, b) => s + b.totalBdt, 0);
  const totalSeats = tours.reduce((s, t) => s + t.capacity, 0);
  const bookedSeats = tours.reduce(
    (s, t) => s + Math.max(0, t.capacity - t.seatsLeft),
    0,
  );
  const occupancy = totalSeats ? Math.round((bookedSeats / totalSeats) * 100) : 0;

  function exportCsv() {
    const rows = [
      ['Metric', 'Value', 'Period'],
      ['Active SSLCommerz Revenue (BDT)', String(grossActive), period],
      ['Archived Tour Revenue (BDT)', String(grossHistory), period],
      ['Seat Occupancy (%)', String(occupancy), period],
      ['Refunded / Cancelled (BDT)', String(refunded), period],
    ];
    const csv = rows.map((r) => r.join(',')).join('\n');
    const blob = new Blob([csv], { type: 'text/csv;charset=utf-8;' });
    const url = URL.createObjectURL(blob);
    const a = document.createElement('a');
    a.href = url;
    a.download = `tour-ostad-report-${period.toLowerCase().replace(/\s+/g, '-')}.csv`;
    a.click();
    URL.revokeObjectURL(url);
    setToast(`Exported financial & occupancy CSV report for "${period}".`);
  }

  return (
    <AdminShell
      eyebrow="Financial & Performance Insights"
      title="Reports & exports"
      subtitle="Track SSLCommerz settlement performance, seat fill rates, and package profitability."
      heroAction={
        <button type="button" className="admin-hero-cta" onClick={exportCsv}>
          {t('↓ Export CSV report')}
        </button>
      }
    >
      <div className="admin-kpi-grid">
        <div className="admin-kpi-card">
          <div className="admin-kpi-top">
            <span>{t('Combined gross revenue')}</span>
            <span className="admin-kpi-icon tone-teal">৳</span>
          </div>
          <strong>
            ৳ {localizeDigits(((grossActive + grossHistory) / 1000).toFixed(1))}K
          </strong>
          <small>SSLCommerz</small>
        </div>
        <div className="admin-kpi-card">
          <div className="admin-kpi-top">
            <span>{t('Average occupancy')}</span>
            <span className="admin-kpi-icon tone-mint">✦</span>
          </div>
          <strong>{localizeDigits(occupancy)}%</strong>
          <small>
            {localizeDigits(bookedSeats)}/{localizeDigits(totalSeats)}
          </small>
        </div>
        <div className="admin-kpi-card">
          <div className="admin-kpi-top">
            <span>{t('SSLCommerz bookings')}</span>
            <span className="admin-kpi-icon tone-sky">▤</span>
          </div>
          <strong>{localizeDigits(bookings.length)}</strong>
          <small>SSLCommerz</small>
        </div>
        <div className="admin-kpi-card">
          <div className="admin-kpi-top">
            <span>{t('Cancelled / Refunded')}</span>
            <span className="admin-kpi-icon tone-coral">×</span>
          </div>
          <strong>৳ {formatNumber(refunded)}</strong>
          <small>SSLCommerz</small>
        </div>
      </div>

      <section className="admin-card">
        <div className="admin-toolbar">
          <div className="admin-dropdown-field" style={{ width: 220 }}>
            <StyledDropdown
              label="Reporting period"
              value={period}
              onChange={setPeriod}
              options={['This month', 'Last month', 'This quarter', 'Full year']}
            />
          </div>
          <button type="button" className="soft-button" onClick={exportCsv}>
            {t('↓ Download CSV')}
          </button>
        </div>

        {toast && (
          <p className="admin-toast" role="status">
            ✓ {toast}
          </p>
        )}

        <div className="admin-card-head">
          <div>
            <div className="admin-card-eyebrow">{t('Package comparison')}</div>
            <h2>{t('Seat utilization by tour package')}</h2>
          </div>
        </div>

        <div style={{ display: 'grid', gap: 14 }}>
          {tours.map((item) => {
            const filled = Math.max(0, item.capacity - item.seatsLeft);
            const pct = item.capacity
              ? Math.round((filled / item.capacity) * 100)
              : 0;
            return (
              <div key={item.id} style={{ display: 'grid', gap: 6 }}>
                <div
                  style={{
                    display: 'flex',
                    justifyContent: 'space-between',
                    fontSize: 13.5,
                  }}
                >
                  <strong>
                    {t(item.title)} ({t(item.destination)})
                  </strong>
                  <span>
                    {localizeDigits(filled)}/{localizeDigits(item.capacity)} ·{' '}
                    <b>{localizeDigits(pct)}%</b>
                  </span>
                </div>
                <div
                  style={{
                    height: 11,
                    borderRadius: 999,
                    background: '#eaf4f1',
                    overflow: 'hidden',
                  }}
                >
                  <span
                    style={{
                      display: 'block',
                      height: '100%',
                      width: `${pct}%`,
                      borderRadius: 999,
                      background: 'linear-gradient(90deg, #08b89d, #0ea5e9)',
                    }}
                  />
                </div>
              </div>
            );
          })}
        </div>
      </section>
    </AdminShell>
  );
}
