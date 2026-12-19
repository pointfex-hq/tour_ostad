'use client';

import Link from 'next/link';
import { useEffect, useState } from 'react';
import { UserShell } from '@/components/user-shell';
import { useLanguage } from '@/components/language-provider';
import { api } from '@/lib/api-client';
import { USE_MOCK_API } from '@/lib/runtime-mode';
import { mapPublicPackageToAccountTour } from '@/lib/user-account';
import {
  DEFAULT_ADMIN_TOURS,
  readStore,
  STORE_KEYS,
  type AdminTourPackage,
} from '@/lib/admin-store';
import {
  DEFAULT_USER_SAVED_SLUGS,
  USER_STORE_KEYS,
  writeStore,
} from '@/lib/user-store';

export default function UserSavedToursPage() {
  const { t, formatNumber, localizeDigits } = useLanguage();
  const [tours, setTours] = useState<AdminTourPackage[]>(DEFAULT_ADMIN_TOURS);
  const [savedSlugs, setSavedSlugs] = useState<string[]>(
    DEFAULT_USER_SAVED_SLUGS,
  );
  const [toast, setToast] = useState('');
  const [loadError, setLoadError] = useState('');
  const [loading, setLoading] = useState(true);
  const [savingSlug, setSavingSlug] = useState<string | null>(null);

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
          if (active) setLoadError(getErrorMessage(error, t('Could not load your saved tours.')));
        })
        .finally(() => {
          if (active) setLoading(false);
        });
      return () => {
        active = false;
      };
    }
    setTours(readStore(STORE_KEYS.tours, DEFAULT_ADMIN_TOURS));
    setSavedSlugs(readStore(USER_STORE_KEYS.saved, DEFAULT_USER_SAVED_SLUGS));
    setLoading(false);
  }, [t]);

  async function removeSaved(slug: string) {
    setLoadError('');
    setSavingSlug(slug);
    try {
      if (!USE_MOCK_API) {
        setSavedSlugs(await api.updateSavedTour(slug, false));
        return;
      }
    const next = savedSlugs.filter((s) => s !== slug);
    setSavedSlugs(next);
    writeStore(USER_STORE_KEYS.saved, next);
    setToast(t('Removed from saved tours.'));
    } catch (error) {
      setLoadError(getErrorMessage(error, t('Could not update your saved tours.')));
    } finally {
      setSavingSlug(null);
    }
  }

  const savedTours = tours.filter((item) => savedSlugs.includes(item.slug));

  return (
    <UserShell
      eyebrow={t('Your Travel Wishlist')}
      title={t('Saved tours')}
      subtitle={t(
        'Keep track of the Bangladesh journeys on your bucket list and jump straight into booking whenever dates open up.',
      )}
      heroAction={
        <Link href="/account/tours" className="admin-hero-cta">
          {t('Browse all tours →')}
        </Link>
      }
    >
      {toast && (
        <p className="admin-toast" role="status">
          ✓ {toast}
        </p>
      )}
      {loadError && (
        <p className="admin-toast is-error" role="alert">
          {loadError}
        </p>
      )}

      {loading ? (
        <section className="admin-card" aria-live="polite">{t('Loading saved tours…')}</section>
      ) : savedTours.length === 0 ? (
        <section className="admin-card">
          <div className="admin-notif-empty">
            <h3>{t('No saved tours yet.')}</h3>
            <p>
              {t(
                'Explore our live departures and tap Save to bookmark your favorite journeys.',
              )}
            </p>
            <Link href="/account/tours" className="primary-button">
              {t('Browse all tours →')}
            </Link>
          </div>
        </section>
      ) : (
        <div className="user-tour-grid">
          {savedTours.map((tour) => (
            <article className="user-tour-card" key={tour.id}>
              <div className="user-tour-cover">
                <img src={tour.coverImage} alt={t(tour.title)} />
                <span className="user-tour-tag">{t(tour.tag)}</span>
              </div>
              <div className="user-tour-body">
                <span
                  className="admin-badge is-teal"
                  style={{ width: 'fit-content' }}
                >
                  {t(tour.destination)} · {localizeDigits(tour.durationDays)}{' '}
                  {t('days')}
                </span>
                <h3>{t(tour.title)}</h3>
                <p>{t(tour.description)}</p>
                <div className="user-tour-price-row">
                  <strong>৳ {formatNumber(tour.adultPrice)}</strong>
                  <small style={{ color: 'var(--muted)' }}>
                    {localizeDigits(tour.departureDate)}
                  </small>
                </div>
                <div className="user-tour-actions">
                  <button
                    type="button"
                    className="admin-row-btn is-danger"
                    disabled={savingSlug === tour.slug}
                    onClick={() => void removeSaved(tour.slug)}
                  >
                    {savingSlug === tour.slug ? t('Saving…') : t('Remove')}
                  </button>
                  <Link
                    href={`/tours/${tour.slug}#booking`}
                    className="primary-button"
                  >
                    {t('Book now →')}
                  </Link>
                </div>
              </div>
            </article>
          ))}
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
