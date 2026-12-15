'use client';

import './catalog-search.css';
import { useEffect, useState } from 'react';
import { tours } from '@/lib/mock-data';
import { TourCard } from '@/components/tour-card';
import { DestinationCombobox } from '@/components/destination-combobox';
import { DurationRangeFields } from '@/components/duration-range-fields';
import { StyledDropdown } from '@/components/styled-dropdown';
import { useLanguage } from '@/components/language-provider';
import {
  DESTINATION_OPTIONS,
  DURATION_OPTIONS,
  SORT_OPTIONS,
  STYLE_OPTIONS,
} from '@/lib/catalog-search-options';

const TOUR_STYLES: Record<string, string> = {
  'pkg-sajek': 'Mountains',
  'pkg-saint-martin': 'Beach',
  'pkg-sylhet': 'Green and wild',
};

function normalizeQuery(raw: string) {
  const trimmed = raw.trim();
  if (!trimmed || trimmed.toLowerCase() === 'anywhere') return '';
  return trimmed.replace(/sajek valley/i, 'Sajek');
}

export default function CatalogPage() {
  const { t, localizeDigits } = useLanguage();
  const [query, setQuery] = useState('');
  const [departureDate, setDepartureDate] = useState('');
  const [type, setType] = useState('All trip styles');
  const [duration, setDuration] = useState('Any duration');
  const [durationMin, setDurationMin] = useState('');
  const [durationMax, setDurationMax] = useState('');
  const [sort, setSort] = useState('Sort: Recommended');

  useEffect(() => {
    const params = new URLSearchParams(location.search);
    const initialQuery = params.get('q') || '';
    if (initialQuery) {
      setQuery(initialQuery === 'Anywhere' ? '' : initialQuery);
    }
    setDepartureDate(params.get('when') || '');
    const initialType = params.get('type') || '';
    const initialDuration = params.get('duration') || '';
    const initialDurationMin = params.get('durationMin') || '';
    const initialDurationMax = params.get('durationMax') || '';
    const initialSort = params.get('sort') || '';
    const initialMood = params.get('mood') || '';
    if (STYLE_OPTIONS.includes(initialType)) {
      setType(initialType);
    } else if (initialMood === 'Wild and high') {
      setType('Mountains');
    } else if (initialMood === 'Sea and sun') {
      setType('Beach');
    }
    if (DURATION_OPTIONS.includes(initialDuration)) {
      setDuration(initialDuration);
    } else if (initialDurationMin || initialDurationMax) {
      setDuration('Custom duration');
    }
    if (
      /^\d+$/.test(initialDurationMin) &&
      Number(initialDurationMin) >= 1 &&
      Number(initialDurationMin) <= 90
    ) {
      setDurationMin(initialDurationMin);
    }
    if (
      /^\d+$/.test(initialDurationMax) &&
      Number(initialDurationMax) >= 1 &&
      Number(initialDurationMax) <= 90
    ) {
      setDurationMax(initialDurationMax);
    }
    if (SORT_OPTIONS.includes(initialSort)) setSort(initialSort);
  }, []);

  const searchNeedle = normalizeQuery(query).toLowerCase();

  const results = tours.filter((tour) => {
    const matchesDuration =
      duration === 'Any duration' ||
      (duration === '1-2 days' && tour.durationDays <= 2) ||
      (duration === '3-4 days' &&
        tour.durationDays >= 3 &&
        tour.durationDays <= 4) ||
      (duration === 'Custom duration' &&
        (!durationMin || tour.durationDays >= Number(durationMin)) &&
        (!durationMax || tour.durationDays <= Number(durationMax)));

    return (
      (tour.title + ' ' + tour.destination).toLowerCase().includes(searchNeedle) &&
      (!departureDate ||
        tour.departures.some((departure) => departure.date === departureDate)) &&
      (type === 'All trip styles' || TOUR_STYLES[tour.id] === type) &&
      matchesDuration
    );
  });

  if (sort === 'Price: low to high') {
    results.sort((a, b) => a.startingPrice.amount - b.startingPrice.amount);
  }
  if (sort === 'Duration: shortest first') {
    results.sort((a, b) => a.durationDays - b.durationDays);
  }

  const hasActiveFilters =
    Boolean(searchNeedle) ||
    Boolean(departureDate) ||
    type !== 'All trip styles' ||
    duration !== 'Any duration' ||
    sort !== 'Sort: Recommended';

  function resetFilters() {
    setQuery('');
    setDepartureDate('');
    setType('All trip styles');
    setDuration('Any duration');
    setDurationMin('');
    setDurationMax('');
    setSort('Sort: Recommended');
  }

  return (
    <section className="page-shell">
      <div className="page-heading">
        <div className="eyebrow">{t('Your next story starts here')}</div>
        <h1>
          {t('Find your kind of')}{' '}
          <em style={{ color: 'var(--red)', fontStyle: 'normal' }}>{t('away.')}</em>
        </h1>
        <p>
          {t(
            'From a one-day food crawl to a four-day cloud chase. Filter by mood, place, or simply follow your curiosity.',
          )}
        </p>
      </div>

      <form
        className="catalog-search-bar search-box"
        onSubmit={(event) => {
          event.preventDefault();
        }}
      >
        <DestinationCombobox
          icon="⌕"
          label={t('Search tours')}
          name="q"
          placeholder="Search a destination"
          value={query}
          onChange={setQuery}
          options={DESTINATION_OPTIONS}
        />
        <StyledDropdown
          icon="⌁"
          label={t('Trip style')}
          name="type"
          value={type}
          onChange={setType}
          options={STYLE_OPTIONS}
        />
        <StyledDropdown
          icon="◷"
          label={t('Duration')}
          name="duration"
          value={duration}
          onChange={setDuration}
          options={DURATION_OPTIONS}
          className="catalog-search-duration"
          customOption="Custom duration"
          customContent={
            <DurationRangeFields
              idPrefix="catalog-duration"
              min={durationMin}
              max={durationMax}
              onMinChange={setDurationMin}
              onMaxChange={setDurationMax}
            />
          }
        />
        <StyledDropdown
          icon="↕"
          label={t('Sort by')}
          name="sort"
          value={sort}
          onChange={setSort}
          options={SORT_OPTIONS}
        />
        <button className="primary-button search-submit" type="submit">
          {t('Search')}
        </button>
      </form>

      <div className="catalog-results-meta">
        <span className="filter-count" aria-live="polite">
          {localizeDigits(results.length)} {t('stories')}
        </span>
        {hasActiveFilters && (
          <button
            type="button"
            className="catalog-reset-btn"
            onClick={resetFilters}
          >
            {t('Reset filters')}
          </button>
        )}
      </div>

      <div className="tour-grid">
        {!results.length && (
          <div className="catalog-empty">
            <p>{t('No matching tours. Try another destination or trip style.')}</p>
            <button
              type="button"
              className="soft-button"
              onClick={resetFilters}
            >
              {t('Show all tours')}
            </button>
          </div>
        )}
        {results.map((tour) => (
          <TourCard key={tour.id} tour={tour} />
        ))}
      </div>
    </section>
  );
}
