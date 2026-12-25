import './tour-actions.css';
import { useState } from 'react';
import Link from 'next/link';
import type { Tour, TourCardData } from '@/lib/types';
import { useLanguage } from '@/components/language-provider';

export function TourCard({ tour }: { tour: Tour | TourCardData }) {
  const { t, formatNumber, localizeDigits } = useLanguage();
  const [saved, setSaved] = useState(false);
  const departure = 'departures' in tour ? tour.departures[0] : undefined;
  const availability = departure?.availability ??
    ('availability' in tour ? tour.availability : 'not_open');
  const seatsLeft = departure?.seatsLeft ??
    ('seatsLeft' in tour ? tour.seatsLeft : 0);
  const nextDeparture = departure?.date ??
    ('nextDeparture' in tour ? tour.nextDeparture : null);

  return (
    <article className="tour-card">
      <div
        className="tour-image"
        style={{ backgroundImage: `url("${tour.coverImage.url}")` }}
      >
        <span className="tour-chip">{t(tour.tag)}</span>
        {tour.coverImage.attribution && (
          <span className="tour-image-credit">
            Photo by{' '}
            <a href={tour.coverImage.attribution.photographerUrl} target="_blank" rel="noreferrer">
              {tour.coverImage.attribution.photographerName}
            </a>{' '}
            on{' '}
            <a href={tour.coverImage.attribution.sourceUrl} target="_blank" rel="noreferrer">
              Unsplash
            </a>
          </span>
        )}
        <button
          className="heart"
          aria-pressed={saved}
          onClick={() => setSaved(!saved)}
          type="button"
          aria-label={`${t('Save')} ${t(tour.title)}`}
        >
          <span aria-hidden="true">{saved ? '♥' : '♡'}</span>
        </button>
      </div>
      <div className="tour-body">
        <h3>
          <Link className="card-target" href={`/tours/${tour.slug}`}>
            {t(tour.title)}
          </Link>
        </h3>
        <p>{t(tour.description)}</p>
        <div className="tour-meta">
          <span>
            {t(tour.destination)} · {localizeDigits(tour.durationDays)}{' '}
            {t('days')} / {localizeDigits(Math.max(0, tour.durationDays - 1))}{' '}
            {t('nights')}
          </span>
          <strong>৳ {formatNumber(tour.startingPrice.amount)}</strong>
        </div>
        <div className="tour-footer">
          {nextDeparture ? (
            <span className={`availability ${availability}`}>
              {localizeDigits(seatsLeft)} {t('seats left')}
            </span>
          ) : (
            <span className="availability not_open">
              {t('No upcoming departures')}
            </span>
          )}
          <div className="tour-actions">
            <Link className="tour-story-button" href={`/tours/${tour.slug}`}>
              {t('See the story ↗')}
            </Link>
            {nextDeparture && (
              <Link
                className="primary-button"
                href={`/tours/${tour.slug}#booking`}
              >
                {t('Book tour')}
              </Link>
            )}
          </div>
        </div>
      </div>
    </article>
  );
}
