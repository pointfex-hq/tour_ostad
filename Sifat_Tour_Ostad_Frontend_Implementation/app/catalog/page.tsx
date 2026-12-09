 'use client';
import { useEffect, useState } from 'react';
import { tours } from '@/lib/mock-data';
import { TourCard } from '@/components/tour-card';
import { StyledDropdown } from '@/components/styled-dropdown';
import { useLanguage } from '@/components/language-provider';

export default function CatalogPage() { const { t } = useLanguage(); const [type, setType] = useState('All trip styles'); const [duration, setDuration] = useState('Any duration'); const [sort, setSort] = useState('Sort: Recommended'); const [query, setQuery] = useState('');
  const [filters, setFilters] = useState({query, type, duration, sort});
  useEffect(() => {
    const initial = new URLSearchParams(location.search).get('q') || '';
    const query = initial === 'Anywhere' ? '' : initial.replace('Sajek Valley','Sajek');
    setQuery(query); setFilters(previous => ({...previous, query}));
  }, []);
  const styles: Record<string,string> = {'pkg-sajek':'Mountains','pkg-saint-martin':'Beach','pkg-sylhet':'Green and wild'};
  const results = tours.filter(tour =>
    (tour.title+' '+tour.destination).toLowerCase().includes(filters.query.trim().toLowerCase()) &&
    (filters.type === 'All trip styles' || styles[tour.id] === filters.type) &&
    (filters.duration === 'Any duration' || (filters.duration === '1-2 days' ? tour.durationDays <= 2 : tour.durationDays >= 3 && tour.durationDays <= 4))
  );
  if(filters.sort === 'Price: low to high') results.sort((a,b) => a.startingPrice.amount-b.startingPrice.amount);
  if(filters.sort === 'Duration: shortest first') results.sort((a,b) => a.durationDays-b.durationDays);
  return <section className="page-shell"><div className="page-heading"><div className="eyebrow">{t('Your next story starts here')}</div><h1>{t('Find your kind of')} <em style={{ color: 'var(--red)', fontStyle: 'normal' }}>{t('away.')}</em></h1><p>{t('From a one-day food crawl to a four-day cloud chase. Filter by mood, place, or simply follow your curiosity.')}</p></div><form className="filter-bar" onSubmit={e => {e.preventDefault(); setFilters({query,type,duration,sort})}}><input aria-label={t("Search tours")} value={query} onChange={e => setQuery(e.target.value)} name="q" placeholder={t('Search tours')} /><StyledDropdown name="type" label={t('Trip style')} value={type} onChange={setType} options={['All trip styles', 'Mountains', 'Beach', 'Green and wild']} /><StyledDropdown name="duration" label={t('Duration')} value={duration} onChange={setDuration} options={['Any duration', '1-2 days', '3-4 days']} /><StyledDropdown name="sort" label={t('Sort by')} value={sort} onChange={setSort} options={['Sort: Recommended', 'Price: low to high', 'Duration: shortest first']} /><button className="primary-button">{t("Search")}</button><span className="filter-count" aria-live="polite">{results.length} {t('stories')}</span></form><div className="tour-grid">{!results.length && <p>No matching tours. Try another destination or trip style.</p>}{results.map((tour) => <TourCard key={tour.id} tour={tour} />)}</div></section>; }
