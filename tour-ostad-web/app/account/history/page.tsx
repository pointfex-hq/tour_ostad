'use client';

import { FormEvent, useEffect, useState } from 'react';
import { UserShell } from '@/components/user-shell';
import { useLanguage } from '@/components/language-provider';
import { api } from '@/lib/api-client';
import { USE_MOCK_API } from '@/lib/runtime-mode';
import {
  mapCompletedBookingToHistory,
} from '@/lib/user-account';
import {
  DEFAULT_USER_HISTORY,
  readStore,
  USER_STORE_KEYS,
  writeStore,
  type UserTourHistoryItem,
} from '@/lib/user-store';

export default function UserTourHistoryPage() {
  const { t, formatNumber, localizeDigits } = useLanguage();
  const [history, setHistory] =
    useState<UserTourHistoryItem[]>(
      USE_MOCK_API ? DEFAULT_USER_HISTORY : [],
    );
  const [activeId, setActiveId] = useState<string | null>(null);
  const [draftRating, setDraftRating] = useState(5);
  const [draftReview, setDraftReview] = useState('');
  const [toast, setToast] = useState('');
  const [loading, setLoading] = useState(true);
  const [loadError, setLoadError] = useState('');

  useEffect(() => {
    if (USE_MOCK_API) {
      setHistory(readStore(USER_STORE_KEYS.history, DEFAULT_USER_HISTORY));
      setLoading(false);
      return;
    }

    let active = true;
    api.accountBookings()
      .then((records) => {
        if (!active) return;
        setHistory(
          records
            .map(mapCompletedBookingToHistory)
            .filter((trip): trip is UserTourHistoryItem => Boolean(trip)),
        );
      })
      .catch((error: unknown) => {
        if (active) {
          setLoadError(
            error instanceof Error
              ? error.message
              : t('Could not load your completed trips.'),
          );
        }
      })
      .finally(() => {
        if (active) setLoading(false);
      });
    return () => {
      active = false;
    };
  }, [t]);

  function openMemories(item: UserTourHistoryItem) {
    setActiveId(item.id);
    setDraftRating(item.rating);
    setDraftReview(item.review);
    setToast('');
  }

  function saveReview(event: FormEvent) {
    event.preventDefault();
    if (!activeId) return;
    if (!USE_MOCK_API) return;
    const next = history.map((item) =>
      item.id === activeId
        ? { ...item, rating: draftRating, review: draftReview.trim() || item.review }
        : item,
    );
    setHistory(next);
    writeStore(USER_STORE_KEYS.history, next);
    setToast(t('Your trip review and rating have been saved!'));
    setActiveId(null);
  }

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

  const totalDays = history.reduce((sum, item) => sum + item.durationDays, 0);
  const destinationsCount = new Set(history.map((item) => item.destination)).size;
  const ratedTrips = history.filter((item) => item.rating > 0);
  const avgRating = ratedTrips.length
    ? (
        ratedTrips.reduce((sum, item) => sum + item.rating, 0) /
        ratedTrips.length
      ).toFixed(1)
    : '—';

  return (
    <UserShell
      eyebrow={t('Past Adventures & Reviews')}
      title={t('Tour history')}
      subtitle={t(
        'Every journey you have completed with Tour Ostad — review your past trips and share a rating in demo mode.',
      )}
    >
      {loadError && (
        <p className="admin-toast is-error" role="alert">
          {loadError}
        </p>
      )}
      <div className="admin-kpi-grid">
        <div className="admin-kpi-card">
          <div className="admin-kpi-top">
            <span>{t('Completed trips')}</span>
            <span className="admin-kpi-icon tone-teal">✓</span>
          </div>
          <strong>{localizeDigits(history.length)}</strong>
          <small>{t('With Tour Ostad groups')}</small>
        </div>
        <div className="admin-kpi-card">
          <div className="admin-kpi-top">
            <span>{t('Total days travelled')}</span>
            <span className="admin-kpi-icon tone-mint">◷</span>
          </div>
          <strong>
            {localizeDigits(totalDays)} {t('days')}
          </strong>
          <small>Bangladesh</small>
        </div>
        <div className="admin-kpi-card">
          <div className="admin-kpi-top">
            <span>{t('Destinations visited')}</span>
            <span className="admin-kpi-icon tone-sky">✦</span>
          </div>
          <strong>{localizeDigits(destinationsCount)}</strong>
          <small>Tour Ostad</small>
        </div>
        <div className="admin-kpi-card">
          <div className="admin-kpi-top">
            <span>{t('Your avg rating')}</span>
            <span className="admin-kpi-icon tone-amber">★</span>
          </div>
          <strong>
            {localizeDigits(avgRating)} / {localizeDigits(5)}
          </strong>
          <small>★ ★ ★ ★ ★</small>
        </div>
      </div>

      {toast && (
        <p className="admin-toast" role="status">
          ✓ {toast}
        </p>
      )}

      <div className="user-tour-grid">
        {history.map((trip) => (
          <article className="user-tour-card" key={trip.id}>
            <div className="user-tour-cover">
              <img src={trip.coverImage} alt={t(trip.tourTitle)} />
              <span className="user-tour-tag">
                {trip.rating > 0
                  ? `★ ${localizeDigits(trip.rating)}/${localizeDigits(5)}`
                  : t('Completed')}
              </span>
            </div>

            <div className="user-tour-body">
              <span
                className="admin-badge is-teal"
                style={{ width: 'fit-content' }}
              >
                {localizeDigits(trip.departureDate)} ·{' '}
                {localizeDigits(trip.durationDays)} {t('days')}
              </span>
              <h3>{t(trip.tourTitle)}</h3>
              <p>
                {trip.review
                  ? `“${trip.review}”`
                  : t('Trip completed with Tour Ostad.')}
              </p>

              <div
                style={{
                  fontSize: 12.5,
                  color: 'var(--muted)',
                  display: 'grid',
                  gap: 3,
                }}
              >
                <span>
                  {t('Lead guide')}: <b>{trip.leadGuide}</b>
                </span>
                <span>
                  {t('Group size')}:{' '}
                  <b>
                    {localizeDigits(trip.groupSize)} {t('travellers')}
                  </b>
                </span>
              </div>

              <div className="user-tour-price-row">
                <strong>৳ {formatNumber(trip.totalPaidBdt)}</strong>
                <button
                  type="button"
                  className="text-link"
                  onClick={() => openMemories(trip)}
                >
                  {t(USE_MOCK_API ? 'View memories & review' : 'View trip details')}
                </button>
              </div>
            </div>
          </article>
        ))}
      </div>
      {loading && (
        <div className="admin-notif-empty" role="status">
          <p>{t('Loading completed trips…')}</p>
        </div>
      )}
      {!loading && history.length === 0 && !loadError && (
        <div className="admin-notif-empty">
          <p>{t('Completed trips will appear here after your departures.')}</p>
        </div>
      )}

      {/* Trip Memories & Review Editor Modal */}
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
            aria-labelledby="user-history-modal-title"
          >
            <div className="admin-modal-header">
              <div>
                <span className="admin-hero-badge">
                  <i aria-hidden="true" /> {activeTrip.badge}
                </span>
                <h3 id="user-history-modal-title">{t(activeTrip.tourTitle)}</h3>
                <p>
                  {t(activeTrip.destination)} ·{' '}
                  {localizeDigits(activeTrip.departureDate)} –{' '}
                  {localizeDigits(activeTrip.endDate)}
                </p>
              </div>
              <button
                type="button"
                className="admin-modal-close"
                aria-label={t('Close')}
                onClick={() => setActiveId(null)}
              >
                ×
              </button>
            </div>

            <form className="admin-modal-body" onSubmit={saveReview}>
              <div className="admin-modal-section is-highlight">
                <div className="admin-modal-section-title">
                  {t('Assigned tour & booking')}
                </div>
                <div className="admin-info-grid">
                  <div>
                    <span>{t('Lead guide')}</span>
                    <strong>{activeTrip.leadGuide}</strong>
                  </div>
                  <div>
                    <span>{t('Co-travellers')}</span>
                    <strong>{activeTrip.coTravellers}</strong>
                  </div>
                  <div>
                    <span>{t('Group size')}</span>
                    <strong>
                      {localizeDigits(activeTrip.groupSize)} {t('travellers')}
                    </strong>
                  </div>
                  <div>
                    <span>{t('Total paid')}</span>
                    <strong>৳ {formatNumber(activeTrip.totalPaidBdt)}</strong>
                  </div>
                </div>
              </div>

              <div className="admin-modal-section">
                <div className="admin-modal-section-title">
                  {t('Trip memories & highlights')}
                </div>
                <ul style={{ margin: 0, paddingLeft: 18, fontSize: 14 }}>
                  {activeTrip.highlights.map((hl) => (
                    <li key={hl}>{hl}</li>
                  ))}
                </ul>
              </div>

              {USE_MOCK_API ? (
                <div className="admin-modal-section is-amber">
                  <div className="admin-modal-section-title">
                    {t('Your personal rating & review')}
                  </div>
                  <div className="user-star-picker" role="group" aria-label="Rating">
                    {[1, 2, 3, 4, 5].map((star) => (
                      <button
                        key={star}
                        type="button"
                        className={`user-star-btn${star <= draftRating ? ' is-active' : ''}`}
                        onClick={() => setDraftRating(star)}
                        aria-label={`${star} stars`}
                      >
                        ★
                      </button>
                    ))}
                  </div>
                  <label className="admin-field">
                    <span>{t('Your personal rating & review')}</span>
                    <textarea
                      rows={3}
                      value={draftReview}
                      onChange={(e) => setDraftReview(e.target.value)}
                    />
                  </label>
                </div>
              ) : (
                <p>{t('Trip reviews are not available yet.')}</p>
              )}

              <div
                style={{
                  display: 'flex',
                  justifyContent: 'flex-end',
                  gap: 10,
                }}
              >
                <button
                  type="button"
                  className="soft-button"
                  onClick={() => setActiveId(null)}
                >
                  {t('Close')}
                </button>
                {USE_MOCK_API && (
                  <button type="submit" className="primary-button">
                    {t('Save review')}
                  </button>
                )}
              </div>
            </form>
          </div>
        </div>
      )}
    </UserShell>
  );
}
