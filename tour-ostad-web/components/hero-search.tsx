'use client';

import { useState } from 'react';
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

type HeroSearchIconName = 'destination' | 'style' | 'duration' | 'sort';

function HeroSearchIcon({ name }: { name: HeroSearchIconName }) {
  return (
    <svg
      className="hero-search-icon"
      viewBox="0 0 24 24"
      fill="none"
      aria-hidden="true"
      focusable="false"
    >
      {name === 'destination' ? (
        <>
          <circle cx="10.8" cy="10.8" r="6.6" />
          <path d="m16 16 4.2 4.2" />
        </>
      ) : name === 'style' ? (
        <>
          <path d="M20.5 3.5c-5.7.2-10.1 1.6-12.5 4-2.1 2.1-2.3 5.2-.5 7l.5.5L4 18.5V21l2.5-.2 3.6-3.6.5.5c1.8 1.8 4.9 1.6 7-.5 2.4-2.4 3.8-6.8 4-12.5Z" />
          <path d="M7.5 16.5c2-3.2 5.1-6.2 9-9" />
        </>
      ) : name === 'duration' ? (
        <>
          <rect x="3.5" y="5" width="17" height="16" rx="2.5" />
          <path d="M7.5 3.5v3M16.5 3.5v3M3.5 9.5h17M8 13h.01M12 13h.01M16 13h.01M8 17h.01M12 17h.01" />
        </>
      ) : (
        <>
          <path d="M4 6h16M4 12h16M4 18h16" />
          <path d="M8 3v6M15 9v6M10 15v6" />
        </>
      )}
    </svg>
  );
}

export function HeroSearch() {
  const { t } = useLanguage();
  const [query, setQuery] = useState('');
  const [style, setStyle] = useState(STYLE_OPTIONS[0]);
  const [duration, setDuration] = useState(DURATION_OPTIONS[0]);
  const [durationMin, setDurationMin] = useState('');
  const [durationMax, setDurationMax] = useState('');
  const [sort, setSort] = useState(SORT_OPTIONS[0]);

  return (
    <form className="search-box hero-search-box" action="/catalog">
      <DestinationCombobox
        icon={<HeroSearchIcon name="destination" />}
        label={t('Search tours')}
        name="q"
        placeholder="Search tours..."
        value={query}
        onChange={setQuery}
        options={DESTINATION_OPTIONS}
        className="hero-search-destination"
      />
      <StyledDropdown
        icon={<HeroSearchIcon name="style" />}
        label={t('Trip style')}
        name="type"
        value={style}
        onChange={setStyle}
        options={STYLE_OPTIONS}
        className="hero-search-style"
      />
      <StyledDropdown
        icon={<HeroSearchIcon name="duration" />}
        label={t('Duration')}
        name="duration"
        value={duration}
        onChange={setDuration}
        options={DURATION_OPTIONS}
        className="hero-search-duration"
        customOption="Custom duration"
        customContent={
          <DurationRangeFields
            idPrefix="hero-duration"
            min={durationMin}
            max={durationMax}
            onMinChange={setDurationMin}
            onMaxChange={setDurationMax}
          />
        }
      />
      {duration === 'Custom duration' && (
        <>
          <input
            type="hidden"
            name={durationMin ? 'durationMin' : undefined}
            value={durationMin}
          />
          <input
            type="hidden"
            name={durationMax ? 'durationMax' : undefined}
            value={durationMax}
          />
        </>
      )}
      <StyledDropdown
        icon={<HeroSearchIcon name="sort" />}
        label={t('Sort by')}
        name="sort"
        value={sort}
        onChange={setSort}
        options={SORT_OPTIONS}
        className="hero-search-sort"
      />
      <button className="primary-button search-submit" type="submit">
        {t('Search')}
      </button>
    </form>
  );
}
