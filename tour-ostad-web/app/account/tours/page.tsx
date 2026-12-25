'use client';

import Link from 'next/link';
import { useEffect, useMemo, useState } from 'react';
import { UserShell } from '@/components/user-shell';
import { useLanguage } from '@/components/language-provider';
import { api } from '@/lib/api-client';
import { USE_MOCK_API } from '@/lib/runtime-mode';
import { mapPublicPackageToAccountTour } from '@/lib/user-account';
import {
  DEFAULT_ADMIN_TOURS,
  readStore,
  STORE_EVENT,
  STORE_KEYS,
  type AdminTourPackage,
} from '@/lib/admin-store';
import {
  DEFAULT_USER_SAVED_SLUGS,
  USER_STORE_KEYS,
  writeStore,
} from '@/lib/user-store';

export default function UserExploreToursPage() {
  const { t, formatNumber, localizeDigits } = useLanguage();
  const [tours, setTours] = useState<AdminTourPackage[]>(
    USE_MOCK_API ? DEFAULT_ADMIN_TOURS : [],
  );
  const [savedSlugs, setSavedSlugs] = useState<string[]>(
    USE_MOCK_API ? DEFAULT_USER_SAVED_SLUGS : [],
  );
  const [query, setQuery] = useState('');
  const [destination, setDestination] = useState('All destinations');
  const [previewId, setPreviewId] = useState<string | null>(null);
  const [savingSlug, setSavingSlug] = useState<string | null>(null);
  const [loadError, setLoadError] = useState('');
  const [loading, setLoading] = useState(true);

  useEffect(() => {
    if (!USE_MOCK_API) {
      let active = true;
      Promise.all([api.publicCatalogPackages(), api.savedTours()])
        .then(([packages, saved]) => {
          if (!active) return;
          setTours(packages.map(mapPublicPackageToAccountTour));
          setSavedSlugs(saved);
        })
        .catch((error: unknown) => {
          if (active) setLoadError(getErrorMessage(error, t('Could not load live tours.')));
        })
        .finally(() => {
          if (active) setLoading(false);
        });
      return () => {
        active = false;
      };
    }

    const sync = () => {
      const stored = readStore<AdminTourPackage[]>(
        STORE_KEYS.tours,
        DEFAULT_ADMIN_TOURS,
      );
      setTours(stored.filter((item) => item.status === 'Published'));
      setSavedSlugs(
        readStore(USER_STORE_KEYS.saved, DEFAULT_USER_SAVED_SLUGS),
      );
      setLoading(false);
    };
    sync();
    window.addEventListener(STORE_EVENT, sync);
    return () => window.removeEventListener(STORE_EVENT, sync);
  }, [t]);

  async function toggleSave(slug: string) {
    setLoadError('');
    setSavingSlug(slug);
    try {
      if (!USE_MOCK_API) {
        setSavedSlugs(await api.updateSavedTour(slug, !savedSlugs.includes(slug)));
        return;
      }
      const next = savedSlugs.includes(slug)
        ? savedSlugs.filter((s) => s !== slug)
        : [...savedSlugs, slug];
      setSavedSlugs(next);
      writeStore(USER_STORE_KEYS.saved, next);
    } catch (error) {
      setLoadError(getErrorMessage(error, t('Could not update your saved tours.')));
    } finally {
      setSavingSlug(null);
    }
  }

  const destinations = useMemo(
    () => [
      'All destinations',
      ...Array.from(new Set(tours.map((item) => item.destination))),
    ],
    [tours],
  );

  const visible = useMemo(() => {
    const needle = query.trim().toLowerCase();
    return tours.filter((item) => {
      if (
        destination !== 'All destinations' &&
        item.destination !== destination
      ) {
        return false;
      }
      if (!needle) return true;
      return [item.title, item.destination, item.tag, item.description]
        .join(' ')
        .toLowerCase()
        .includes(needle);
    });
  }, [tours, query, destination]);

  const activeTour = previewId
    ? tours.find((item) => item.id === previewId) ?? null
    : null;

  useEffect(() => {
    if (!activeTour) return;
    const prev = document.body.style.overflow;
    document.body.style.overflow = 'hidden';
    const onKey = (e: KeyboardEvent) => {
      if (e.key === 'Escape') setPreviewId(null);
    };
    document.addEventListener('keydown', onKey);
    return () => {
      document.body.style.overflow = prev;
      document.removeEventListener('keydown', onKey);
    };
  }, [activeTour]);

  return (
    <UserShell
      eyebrow={t('Live Tour Catalog')}
      title={t('Explore tour packages')}
      subtitle={t(
        'Browse every active Tour Ostad departure, inspect full day-by-day itineraries, save favorites, or reserve your seats.',
      )}
      heroAction={
        <Link href="/custom-tour" className="admin-hero-cta">
          {t('Plan custom tour →')}
        </Link>
      }
    >
      <section className="admin-card">
        {loadError && (
          <p className="admin-toast is-error" role="alert">
            {loadError}
          </p>
        )}
        <div className="admin-toolbar">
          <div className="admin-search-wrap">
            <span className="admin-search-icon" aria-hidden="true">
              ⌕
            </span>
            <input
              value={query}
              onChange={(e) => setQuery(e.target.value)}
              placeholder={t('Search destination or tour name...')}
              aria-label={t('Search tours')}
            />
          </div>

          <div
            className="admin-filter-tabs"
            role="group"
            aria-label={t('All destinations')}
          >
            {destinations.map((dest) => (
              <button
                key={dest}
                type="button"
                className={`admin-tab-btn${destination === dest ? ' is-active' : ''}`}
                onClick={() => setDestination(dest)}
              >
                {t(dest)}
              </button>
            ))}
          </div>
        </div>

        {loading ? (
          <p className="admin-toast" aria-live="polite">
            {t('Loading tours…')}
          </p>
        ) : visible.length === 0 ? (
          <div className="admin-notif-empty">
            {t('No tours match your search.')}
          </div>
        ) : (
          <div className="user-tour-grid">
            {visible.map((tour) => {
              const isSaved = savedSlugs.includes(tour.slug);
              return (
                <article className="user-tour-card" key={tour.id}>
                  <div className="user-tour-cover">
                    <img src={tour.coverImage} alt={t(tour.title)} />
                    <span className="user-tour-tag">{t(tour.tag)}</span>
                    <button
                      type="button"
                      className={`user-tour-save-btn${isSaved ? ' is-saved' : ''}`}
                      disabled={savingSlug !== null}
                      onClick={() => void toggleSave(tour.slug)}
                    >
                      {savingSlug === tour.slug
                        ? t('Saving…')
                        : isSaved
                          ? t('Saved ♥')
                          : t('Save ♡')}
                    </button>
                  </div>

                  <div className="user-tour-body">
                    <div style={{ display: 'flex', gap: 6, flexWrap: 'wrap' }}>
                      <span className="admin-badge is-teal">
                        {t(tour.destination)} · {localizeDigits(tour.durationDays)}{' '}
                        {t('days')}
                      </span>
                      <span className="admin-badge">
                        {localizeDigits(tour.seatsLeft)} {t('seats open')}
                      </span>
                    </div>
                    <h3>{t(tour.title)}</h3>
                    <p>{t(tour.description)}</p>
                    <div className="user-tour-price-row">
                      <div>
                        <strong>৳ {formatNumber(tour.adultPrice)}</strong>
                        <small
                          style={{
                            display: 'block',
                            color: 'var(--muted)',
                            fontSize: 11.5,
                          }}
                        >
                          {t(USE_MOCK_API ? 'per adult' : 'starting from')}
                          {tour.departureDate && (
                            <> · {localizeDigits(tour.departureDate)}</>
                          )}
                        </small>
                      </div>
                    </div>
                    <div className="user-tour-actions">
                      {USE_MOCK_API ? (
                        <button
                          type="button"
                          className="soft-button"
                          onClick={() => setPreviewId(tour.id)}
                        >
                          {t('Preview details')}
                        </button>
                      ) : (
                        <Link
                          href={`/tours/${tour.slug}`}
                          className="soft-button"
                        >
                          {t('View details')}
                        </Link>
                      )}
                      <Link
                        href={`/tours/${tour.slug}#booking`}
                        className="primary-button"
                      >
                        {t('Book now →')}
                      </Link>
                    </div>
                  </div>
                </article>
              );
            })}
          </div>
        )}
      </section>

      {/* Tour Package Full Preview Modal */}
      {activeTour && (
        <div
          className="admin-modal-backdrop"
          role="presentation"
          onClick={(e) => {
            if (e.target === e.currentTarget) setPreviewId(null);
          }}
        >
          <div
            className="admin-modal is-wide"
            role="dialog"
            aria-modal="true"
            aria-labelledby="user-tour-preview-title"
          >
            <div className="admin-modal-header">
              <div>
                <span className="admin-hero-badge">
                  <i aria-hidden="true" /> {t(activeTour.destination)} ·{' '}
                  {localizeDigits(activeTour.durationDays)} {t('days')} ·{' '}
                  {localizeDigits(activeTour.departureDate)}
                </span>
                <h3 id="user-tour-preview-title">{t(activeTour.title)}</h3>
                <p>
                  {t('Meeting point')}: {t(activeTour.meetingPoint)} · ৳{' '}
                  {formatNumber(activeTour.adultPrice)} {t('per adult')}
                </p>
              </div>
              <button
                type="button"
                className="admin-modal-close"
                aria-label={t('Close')}
                onClick={() => setPreviewId(null)}
              >
                ×
              </button>
            </div>

            <div className="admin-modal-body">
              <img
                src={activeTour.coverImage}
                alt={t(activeTour.title)}
                style={{
                  width: '100%',
                  height: 220,
                  objectFit: 'cover',
                  borderRadius: 16,
                  display: 'block',
                }}
              />

              <p style={{ margin: 0, fontSize: 14.5, color: 'var(--ink)' }}>
                {t(activeTour.description)}
              </p>

              <div className="admin-modal-section is-highlight">
                <div className="admin-modal-section-title">
                  {t('Day-by-day itinerary')}
                </div>
                <div style={{ display: 'grid', gap: 10 }}>
                  {activeTour.itinerary.map((day) => (
                    <div
                      key={day.day}
                      style={{
                        padding: '12px 14px',
                        borderRadius: 12,
                        background: '#fff',
                        border: '1px solid #d5ebe4',
                      }}
                    >
                      <span className="admin-badge is-teal">{t(day.day)}</span>
                      <strong
                        style={{ display: 'block', marginTop: 6, fontSize: 14.5 }}
                      >
                        {t(day.title)}
                      </strong>
                      <p
                        style={{
                          margin: '4px 0 0',
                          fontSize: 13.5,
                          color: 'var(--muted)',
                        }}
                      >
                        {t(day.body)}
                      </p>
                      {!!day.slots?.length && (
                        <div className="user-tour-schedule">
                          <strong>{t('Day & night schedule')}</strong>
                          {day.slots.map((slot, index) => (
                            <div
                              className="user-tour-schedule-row"
                              key={`${slot.time}-${index}`}
                            >
                              <span>
                                {localizeDigits(slot.time)} · {t(slot.window)}
                              </span>
                              <p>{t(slot.activity)}</p>
                            </div>
                          ))}
                        </div>
                      )}
                    </div>
                  ))}
                </div>
              </div>

              <div className="admin-form-grid">
                <div className="admin-modal-section">
                  <div className="admin-modal-section-title">
                    {t('Included in this trip')}
                  </div>
                  <ul style={{ margin: 0, paddingLeft: 18, fontSize: 13.5 }}>
                    {activeTour.inclusions.map((inc) => (
                      <li key={inc}>{t(inc)}</li>
                    ))}
                  </ul>
                </div>

                <div className="admin-modal-section is-amber">
                  <div className="admin-modal-section-title">
                    {t('Not included')}
                  </div>
                  <ul style={{ margin: 0, paddingLeft: 18, fontSize: 13.5 }}>
                    {activeTour.exclusions.map((exc) => (
                      <li key={exc}>{t(exc)}</li>
                    ))}
                  </ul>
                </div>
              </div>
            </div>

            <div className="admin-modal-footer">
              <Link
                href={`/tours/${activeTour.slug}`}
                className="soft-button"
              >
                {t('Open full tour page ↗')}
              </Link>
              <Link
                href={`/tours/${activeTour.slug}#booking`}
                className="primary-button"
              >
                {t('Proceed to booking →')}
              </Link>
            </div>
          </div>
        </div>
      )}
    </UserShell>
  );
}

function getErrorMessage(error: unknown, fallback: string): string {
  if (error instanceof Error) return error.message;
  if (
    typeof error === 'object' &&
    error !== null &&
    'error' in error &&
    typeof error.error === 'object' &&
    error.error !== null &&
    'message' in error.error &&
    typeof error.error.message === 'string'
  ) {
    return error.error.message;
  }
  return fallback;
}
