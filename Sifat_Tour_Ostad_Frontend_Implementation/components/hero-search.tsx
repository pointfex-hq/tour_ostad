'use client';

import { useEffect, useRef, useState } from 'react';
import { useLanguage } from '@/components/language-provider';

type SearchDropdownProps = {
  icon: string;
  label: string;
  name: string;
  placeholder: string;
  value: string;
  options: string[];
  onChange: (value: string) => void;
};

function SearchDropdown({ icon, label, name, placeholder, value, options, onChange }: SearchDropdownProps) {
  const { t } = useLanguage();
  const [open, setOpen] = useState(false);
  const rootRef = useRef<HTMLDivElement>(null);

  useEffect(() => {
    function closeOnOutsideClick(event: MouseEvent) {
      if (rootRef.current && !rootRef.current.contains(event.target as Node)) setOpen(false);
    }
    function closeOnEscape(event: KeyboardEvent) {
      if (event.key === 'Escape') setOpen(false);
    }
    document.addEventListener('mousedown', closeOnOutsideClick);
    document.addEventListener('keydown', closeOnEscape);
    return () => {
      document.removeEventListener('mousedown', closeOnOutsideClick);
      document.removeEventListener('keydown', closeOnEscape);
    };
  }, []);

  return <div className={`search-field dropdown-field${open ? ' is-open' : ''}`} ref={rootRef}>
    <span className="search-icon" aria-hidden="true">{icon}</span>
    <div className="dropdown-control">
      <label>{label}</label>
      <button className="dropdown-trigger" type="button" aria-haspopup="listbox" aria-expanded={open} onClick={() => setOpen((current) => !current)}>
        <span className={value ? 'selected-value' : 'placeholder-value'}>{t(value || placeholder)}</span>
        <span className="dropdown-chevron" aria-hidden="true">⌄</span>
      </button>
      {open && <div className="dropdown-menu" role="listbox" aria-label={label}>
        {options.map((option) => <button className={`dropdown-option${option === value ? ' selected' : ''}`} type="button" role="option" aria-selected={option === value} key={option} onClick={() => { onChange(option); setOpen(false); }}>
          <span>{t(option)}</span>{option === value && <span className="option-check" aria-hidden="true">✓</span>}
        </button>)}
      </div>}
      <input type="hidden" name={name} value={value} />
    </div>
  </div>;
}

export function HeroSearch() {
  const { t } = useLanguage();
  const [destination, setDestination] = useState('');
  const [date, setDate] = useState('Any date');
  const [mood, setMood] = useState('Anything goes');
  const [travellers, setTravellers] = useState('2 travellers');

  return <form className="search-box" action="/catalog">
    <SearchDropdown icon="⌕" label={t('Where to?')} name="q" placeholder="Search a destination" value={destination} onChange={setDestination} options={['Anywhere', 'Sajek Valley', 'Saint Martin', 'Sylhet', 'Sundarbans']} />
    <SearchDropdown icon="◷" label={t('When')} name="when" placeholder="Any date" value={date} onChange={setDate} options={['Any date', 'December 2026', 'January 2027', 'February 2027']} />
    <SearchDropdown icon="⌁" label={t('Trip mood')} name="mood" placeholder="Anything goes" value={mood} onChange={setMood} options={['Anything goes', 'Slow and easy', 'Wild and high', 'Sea and sun']} />
    <SearchDropdown icon="♧" label={t('Travellers')} name="travellers" placeholder="2 travellers" value={travellers} onChange={setTravellers} options={['1 traveller', '2 travellers', '3 travellers', '4+ travellers']} />
    <button className="primary-button search-submit" type="submit">{t('Search')}</button>
  </form>;
}
