'use client';

import Link from 'next/link';
import type { Tour } from '@/lib/types';
import { TripGallery } from '@/components/trip-gallery';
import { TripGuide } from '@/components/trip-guide';
import { BookingFlow } from '@/components/booking-flow';
import { useLanguage } from '@/components/language-provider';

export function TourDetailView({ tour }: { tour: Tour }) {
  const { t, formatNumber, localizeDigits } = useLanguage();
  const departure = tour.departures[0];

  return (
    <section className="page-shell">
      <Link className="text-link" href="/catalog">
        {t('← Back to tours')}
      </Link>
      <div className="detail-layout" style={{ marginTop: 20 }}>
        <TripGallery key={tour.id} tour={tour} />
        <div className="detail-copy">
          <span className="pill">{t(tour.tag)}</span>
          <h1>{t(tour.title)}</h1>
          <p>{t(tour.description)}</p>
          <div className="pill-row">
            <span className="pill">{t(tour.destination)}</span>
            <span className="pill">
              {localizeDigits(tour.durationDays)} {t('days')} /{' '}
              {localizeDigits(Math.max(0, tour.durationDays - 1))} {t('nights')}
            </span>
            <span className="pill">{t(tour.difficulty)}</span>
          </div>
          <div className="detail-card">
            <span className="eyebrow">{t('From')}</span>
            <div className="detail-price">
              ৳ {formatNumber(tour.startingPrice.amount)}{' '}
              <small>{t('per person')}</small>
            </div>
            {departure ? (
              <p>
                {t('Next departure:')} {localizeDigits(departure.date)} ·{' '}
                {localizeDigits(departure.seatsLeft)} {t('seats left')}
              </p>
            ) : (
              <p>{t('No upcoming departures')}</p>
            )}
          </div>
          <div className="trip-links">
            {departure && (
              <a className="primary-button" href="#booking">
                {t('Book This Tour')}
              </a>
            )}
            <Link
              className="outline-button"
              href={
                '/custom-tour?destination=' +
                encodeURIComponent(tour.destination)
              }
            >
              {t('Create Custom Tour Plan')}
            </Link>
          </div>
          <h3>{t('Highlights')}</h3>
          <p>{tour.itinerary.map((day) => t(day.title)).join(' · ')}</p>
        </div>
      </div>
      <TripGuide tour={tour} />
      {departure && (
        <div id="booking">
          <BookingFlow tour={tour} />
        </div>
      )}
    </section>
  );
}
