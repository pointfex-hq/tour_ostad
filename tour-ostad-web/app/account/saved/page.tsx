'use client';

import Link from 'next/link';
import { useEffect, useState } from 'react';
import { UserShell } from '@/components/user-shell';
import { useLanguage } from '@/components/language-provider';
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

  useEffect(() => {
    setTours(readStore(STORE_KEYS.tours, DEFAULT_ADMIN_TOURS));
    setSavedSlugs(readStore(USER_STORE_KEYS.saved, DEFAULT_USER_SAVED_SLUGS));
  }, []);

  function removeSaved(slug: string) {
    const next = savedSlugs.filter((s) => s !== slug);
    setSavedSlugs(next);
    writeStore(USER_STORE_KEYS.saved, next);
    setToast(t('Removed from saved tours.'));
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

      {savedTours.length === 0 ? (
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
                    onClick={() => removeSaved(tour.slug)}
                  >
                    {t('Remove')}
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
