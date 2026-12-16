'use client';

import { useEffect, useMemo, useState } from 'react';
import { AdminShell, AdminTable } from '@/components/admin-shell';
import { useLanguage } from '@/components/language-provider';
import { apiFetch, type ApiError } from '@/lib/api-client';
import { USE_MOCK_API } from '@/lib/runtime-mode';
import {
  DEFAULT_HISTORY,
  readStore,
  STORE_KEYS,
  type TourHistoryRecord,
} from '@/lib/admin-store';

export default function AdminTourHistoryPage() {
  const { t, formatNumber, localizeDigits } = useLanguage();
  const [history, setHistory] = useState<TourHistoryRecord[]>(DEFAULT_HISTORY);
  const [loading, setLoading] = useState(!USE_MOCK_API);
  const [error, setError] = useState('');
  const [reload, setReload] = useState(0);
  const [query, setQuery] = useState('');
  const [statusFilter, setStatusFilter] = useState<
    'All' | 'Completed' | 'Cancelled' | 'Archived'
  >('All');
  const [activeId, setActiveId] = useState<string | null>(null);

  useEffect(() => {
    if (USE_MOCK_API) {
      setHistory(readStore(STORE_KEYS.history, DEFAULT_HISTORY));
      setLoading(false);
      return;
    }

    const controller = new AbortController();
    setLoading(true);
    setError('');
    apiFetch<TourHistoryRecord[]>('/admin/history', {
      forceLive: true,
      refreshSessionOnUnauthorized: true,
      signal: controller.signal,
    })
      .then((rows) => {
        if (!controller.signal.aborted) setHistory(rows);
      })
      .catch((reason: unknown) => {
        if (controller.signal.aborted) return;
        const apiError = reason as ApiError;
        setError(apiError.error?.message ?? 'Could not load tour history.');
      })
      .finally(() => {
        if (!controller.signal.aborted) setLoading(false);
      });
    return () => controller.abort();
  }, [reload]);

  const visible = useMemo(() => {
    const needle = query.trim().toLowerCase();
    return history.filter((item) => {
      if (statusFilter !== 'All' && item.status !== statusFilter) return false;
      if (!needle) return true;
      return [
        item.tourTitle,
        item.destination,
        item.leadGuide,
        item.departureDate,
        item.settlementRef,
      ]
        .join(' ')
        .toLowerCase()
        .includes(needle);
    });
  }, [history, query, statusFilter]);

  const activeTrip = activeId
    ? history.find((item) => item.id === activeId) ?? null
    : null;

  useEffect(() => {
    if (!activeTrip) return;
    const prev = document.body.style.overflow;
    document.body.style.overflow = 'hidden';
    const onKey = (e: KeyboardEvent) => {
      if (e.key === 'Escape') setActiveId(null);
    };
    document.addEventListener('keydown', onKey);
    return () => {
      document.body.style.overflow = prev;
      document.removeEventListener('keydown', onKey);
    };
  }, [activeTrip]);

  const completedTrips = history.filter((h) => h.status === 'Completed');
  const totalTravellers = history.reduce((s, h) => s + h.travellersServed, 0);
  const totalRevenue = history.reduce((s, h) => s + h.revenueBdt, 0);
  const avgRating = completedTrips.length
    ? (
        completedTrips.reduce((s, h) => s + h.rating, 0) /
        completedTrips.length
      ).toFixed(1)
    : '—';

  return (
    <AdminShell
      eyebrow="Archive & Track Record"
      title="Tour history"
      subtitle="Complete archive of all previous tour packages, completed departures, financial settlements, guest counts, lead guides, and post-trip debriefs."
      heroAction={
        <div className="admin-hero-stat">
          <strong>{localizeDigits(history.length)}</strong>
          <span>{t('Archived departures')}</span>
        </div>
      }
    >
      {USE_MOCK_API && (
        <p className="admin-section-note" role="note">
          {t('Demo history is stored in this browser only. Live mode loads completed departures and verified financial records from MongoDB.')}
        </p>
      )}
      {error && (
        <div className="form-error" role="alert">
          <p>{t(error)}</p>
          <button type="button" className="soft-button" onClick={() => setReload((value) => value + 1)}>
            {t('Retry')}
          </button>
        </div>
      )}
      <div className="admin-kpi-grid">
        <div className="admin-kpi-card">
          <div className="admin-kpi-top">
            <span>{t('Completed departures')}</span>
            <span className="admin-kpi-icon tone-teal">✓</span>
          </div>
          <strong>{localizeDigits(completedTrips.length)}</strong>
          <small>
            {localizeDigits(history.length)} {t('Archived departures')}
          </small>
        </div>
        <div className="admin-kpi-card">
          <div className="admin-kpi-top">
            <span>{t('Travellers served')}</span>
            <span className="admin-kpi-icon tone-mint">♧</span>
          </div>
          <strong>{localizeDigits(totalTravellers)}</strong>
          <small>{t('Completed departures')}</small>
        </div>
        <div className="admin-kpi-card">
          <div className="admin-kpi-top">
            <span>{t('Historical revenue')}</span>
            <span className="admin-kpi-icon tone-sky">৳</span>
          </div>
          <strong>৳ {localizeDigits((totalRevenue / 1000).toFixed(1))}K</strong>
          <small>SSLCommerz</small>
        </div>
        <div className="admin-kpi-card">
          <div className="admin-kpi-top">
            <span>{t('Average guest rating')}</span>
            <span className="admin-kpi-icon tone-amber">★</span>
          </div>
          <strong>
            {localizeDigits(avgRating)} / {localizeDigits(5)}
          </strong>
          <small>★ ★ ★ ★ ★</small>
        </div>
      </div>

      <section className="admin-card">
        <div className="admin-toolbar">
          <div className="admin-search-wrap">
            <span className="admin-search-icon" aria-hidden="true">
              ⌕
            </span>
            <input
              value={query}
              onChange={(e) => setQuery(e.target.value)}
              placeholder={t('Search tours, destination, guide, or settlement...')}
              aria-label={t('Tour history')}
            />
          </div>

          <div
            className="admin-filter-tabs"
            role="group"
            aria-label={t('Tour history')}
          >
            {(['All', 'Completed', 'Cancelled', 'Archived'] as const).map(
              (st) => (
                <button
                  key={st}
                  type="button"
                  className={`admin-tab-btn${statusFilter === st ? ' is-active' : ''}`}
                  onClick={() => setStatusFilter(st)}
                >
                  {t(st)}
                </button>
              ),
            )}
          </div>
        </div>

        <AdminTable>
          <thead>
            <tr>
              <th>{t('Past Tour Package')}</th>
              <th>{t('Dates')}</th>
              <th>{t('Travellers')}</th>
              <th>{t('Revenue')}</th>
              <th>{t('Lead Guide')}</th>
              <th>{t('Rating')}</th>
              <th>{t('Status')}</th>
              <th>{t('Report')}</th>
            </tr>
          </thead>
          <tbody>
            {loading ? (
              <tr>
                <td colSpan={8} style={{ textAlign: 'center', padding: 28 }}>
                  {t('Loading tour history…')}
                </td>
              </tr>
            ) : visible.length === 0 ? (
              <tr>
                <td colSpan={8} style={{ textAlign: 'center', padding: 28 }}>
                  {t('No tour history matches this view.')}
                </td>
              </tr>
            ) : (
              visible.map((item) => (
                <tr key={item.id}>
                  <td>
                    <div
                      style={{ display: 'flex', alignItems: 'center', gap: 12 }}
                    >
                      <img
                        src={item.coverImage}
                        alt=""
                        style={{
                          width: 52,
                          height: 40,
                          borderRadius: 9,
                          objectFit: 'cover',
                          flexShrink: 0,
                          border: '1px solid #dcece7',
                        }}
                      />
                      <div>
                        <b>{t(item.tourTitle)}</b>
                        <small>
                          {t(item.destination)} ·{' '}
                          {localizeDigits(item.durationDays)} {t('days')}
                        </small>
                      </div>
                    </div>
                  </td>
                  <td>
                    <b>{localizeDigits(item.departureDate)}</b>
                    <small>
                      {t('to')} {localizeDigits(item.endDate)}
                    </small>
                  </td>
                  <td>
                    <b>
                      {localizeDigits(item.travellersServed)}/
                      {localizeDigits(item.capacity)}
                    </b>
                  </td>
                  <td>
                    <b>৳ {formatNumber(item.revenueBdt)}</b>
                    <small>{item.settlementRef}</small>
                  </td>
                  <td>{item.leadGuide}</td>
                  <td>
                    {item.rating > 0 ? (
                      <span className="admin-badge is-amber">
                        ★ {localizeDigits(item.rating.toFixed(1))}
                      </span>
                    ) : (
                      '—'
                    )}
                  </td>
                  <td>
                    <span
                      className={`admin-badge ${
                        item.status === 'Completed'
                          ? 'is-completed'
                          : item.status === 'Cancelled'
                            ? 'is-cancelled'
                            : ''
                      }`}
                    >
                      {t(item.status)}
                    </span>
                  </td>
                  <td>
                    <button
                      type="button"
                      className="text-link"
                      onClick={() => setActiveId(item.id)}
                    >
                      {t('View report')}
                    </button>
                  </td>
                </tr>
              ))
            )}
          </tbody>
        </AdminTable>
      </section>

      {/* Historical Trip Report Modal */}
      {activeTrip && (
        <div
          className="admin-modal-backdrop"
          role="presentation"
          onClick={(e) => {
            if (e.target === e.currentTarget) setActiveId(null);
          }}
        >
          <div
            className="admin-modal"
            role="dialog"
            aria-modal="true"
            aria-labelledby="history-modal-title"
          >
            <div className="admin-modal-header">
              <div>
                <span className="admin-hero-badge">
                  <i aria-hidden="true" /> {activeTrip.status} ·{' '}
                  {activeTrip.settlementRef}
                </span>
                <h3 id="history-modal-title">{activeTrip.tourTitle}</h3>
                <p>
                  {activeTrip.destination} · {activeTrip.departureDate} –{' '}
                  {activeTrip.endDate} ({activeTrip.durationDays} days)
                </p>
              </div>
              <button
                type="button"
                className="admin-modal-close"
                aria-label="Close trip report"
                onClick={() => setActiveId(null)}
              >
                ×
              </button>
            </div>

            <div className="admin-modal-body">
              <div className="admin-modal-section is-highlight">
                <div className="admin-modal-section-title">
                  Departure &amp; financial summary
                </div>
                <div className="admin-info-grid">
                  <div>
                    <span>Travellers served</span>
                    <strong>
                      {activeTrip.travellersServed} of {activeTrip.capacity}{' '}
                      seats
                    </strong>
                  </div>
                  <div>
                    <span>Revenue settled (SSLCommerz)</span>
                    <strong>৳ {activeTrip.revenueBdt.toLocaleString()}</strong>
                  </div>
                  <div>
                    <span>Lead field guide</span>
                    <strong>{activeTrip.leadGuide}</strong>
                  </div>
                  <div>
                    <span>Guest rating &amp; safety</span>
                    <strong>
                      {activeTrip.rating > 0
                        ? `★ ${activeTrip.rating.toFixed(1)}/5`
                        : 'N/A'}{' '}
                      · {activeTrip.incidentsCount} incident
                      {activeTrip.incidentsCount === 1 ? '' : 's'}
                    </strong>
                  </div>
                </div>
              </div>

              <div className="admin-modal-section">
                <div className="admin-modal-section-title">
                  Trip highlights &amp; operational milestones
                </div>
                <ul
                  style={{
                    margin: 0,
                    paddingLeft: 18,
                    display: 'grid',
                    gap: 6,
                    fontSize: 14,
                    color: 'var(--ink)',
                  }}
                >
                  {activeTrip.highlights.map((hl) => (
                    <li key={hl}>{hl}</li>
                  ))}
                </ul>
              </div>

              <div className="admin-modal-section is-amber">
                <div className="admin-modal-section-title">
                  Post-trip debrief notes
                </div>
                <p style={{ margin: 0, fontSize: 14, color: 'var(--ink)' }}>
                  {activeTrip.postTripSummary}
                </p>
              </div>
            </div>

            <div className="admin-modal-footer">
              <span className="admin-badge is-teal">
                Settlement ref: {activeTrip.settlementRef}
              </span>
              <button
                type="button"
                className="primary-button"
                onClick={() => setActiveId(null)}
              >
                Close report
              </button>
            </div>
          </div>
        </div>
      )}
    </AdminShell>
  );
}
