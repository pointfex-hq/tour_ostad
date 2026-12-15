'use client';

import { useState } from 'react';
import { useLanguage } from '@/components/language-provider';
import { DestinationCombobox } from '@/components/destination-combobox';
import { StyledDropdown } from '@/components/styled-dropdown';

const DESTINATION_OPTIONS = ['Anywhere', 'Sajek Valley', 'Saint Martin', 'Sylhet', 'Sundarbans'];
const DATE_OPTIONS = ['Any date', 'December 2026', 'January 2027', 'February 2027'];
const MOOD_OPTIONS = ['Anything goes', 'Slow and easy', 'Wild and high', 'Sea and sun'];
const TRAVELLER_OPTIONS = ['1 traveller', '2 travellers', '3 travellers', '4+ travellers'];

export function HeroSearch() {
  const { t } = useLanguage();
  const [destination, setDestination] = useState('');
  const [date, setDate] = useState('Any date');
  const [mood, setMood] = useState('Anything goes');
  const [travellers, setTravellers] = useState('2 travellers');

  return (
    <form className="search-box" action="/catalog">
      <DestinationCombobox
        icon="⌕"
        label={t('Where to?')}
        name="q"
        placeholder="Search a destination"
        value={destination}
        onChange={setDestination}
        options={DESTINATION_OPTIONS}
      />
      <StyledDropdown
        icon="◷"
        label={t('When')}
        name="when"
        placeholder="Any date"
        value={date}
        onChange={setDate}
        options={DATE_OPTIONS}
      />
      <StyledDropdown
        icon="⌁"
        label={t('Trip mood')}
        name="mood"
        placeholder="Anything goes"
        value={mood}
        onChange={setMood}
        options={MOOD_OPTIONS}
      />
      <StyledDropdown
        icon="♧"
        label={t('Travellers')}
        name="travellers"
        placeholder="2 travellers"
        value={travellers}
        onChange={setTravellers}
        options={TRAVELLER_OPTIONS}
      />
      <button className="primary-button search-submit" type="submit">
        {t('Search')}
      </button>
    </form>
  );
}
