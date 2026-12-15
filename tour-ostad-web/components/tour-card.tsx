import './tour-actions.css';
import { useState } from 'react';
import Link from 'next/link';
import { Tour } from '@/lib/types';
import { useLanguage } from '@/components/language-provider';

export function TourCard({ tour }: { tour: Tour }) {
  const { t, formatNumber, localizeDigits } = useLanguage();
  const [saved, setSaved] = useState(false);
  const departure = tour.departures[0];

  return (
    <article className="tour-card">
      <div
        className="tour-image"
        style={{ backgroundImage: `url("${tour.coverImage.url}")` }}
      >
        <span className="tour-chip">{t(tour.tag)}</span>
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
            {t('days')}
          </span>
          <strong>৳ {formatNumber(tour.startingPrice.amount)}</strong>
        </div>
        <div className="tour-footer">
          <span className={`availability ${departure.availability}`}>
            {localizeDigits(departure.seatsLeft)} {t('seats left')}
          </span>
          <div className="tour-actions">
            <Link className="tour-story-button" href={`/tours/${tour.slug}`}>
              {t('See the story ↗')}
            </Link>
            <Link
              className="primary-button"
              href={`/tours/${tour.slug}#booking`}
            >
              {t('Book tour')}
            </Link>
          </div>
        </div>
      </div>
    </article>
  );
}
