 'use client';
import { useState } from 'react';
import { tours } from '@/lib/mock-data';
import { TourCard } from '@/components/tour-card';
import { StyledDropdown } from '@/components/styled-dropdown';
import { useLanguage } from '@/components/language-provider';

export default function CatalogPage() { const { t } = useLanguage(); const [type, setType] = useState('All trip styles'); const [duration, setDuration] = useState('Any duration'); const [sort, setSort] = useState('Sort: Recommended'); return <section className="page-shell"><div className="page-heading"><div className="eyebrow">{t('Your next story starts here')}</div><h1>{t('Find your kind of')} <em style={{ color: 'var(--red)', fontStyle: 'normal' }}>{t('away.')}</em></h1><p>{t('From a one-day food crawl to a four-day cloud chase. Filter by mood, place, or simply follow your curiosity.')}</p></div><form className="filter-bar"><input name="q" placeholder={t('Search tours')} /><StyledDropdown name="type" label={t('Trip style')} value={type} onChange={setType} options={['All trip styles', 'Mountains', 'Beach', 'Green and wild']} /><StyledDropdown name="duration" label={t('Duration')} value={duration} onChange={setDuration} options={['Any duration', '1-2 days', '3-4 days']} /><StyledDropdown name="sort" label={t('Sort by')} value={sort} onChange={setSort} options={['Sort: Recommended', 'Price: low to high', 'Newest']} /><span className="filter-count">{tours.length} {t('stories')}</span></form><div className="tour-grid">{tours.map((tour) => <TourCard key={tour.id} tour={tour} />)}</div></section>; }
