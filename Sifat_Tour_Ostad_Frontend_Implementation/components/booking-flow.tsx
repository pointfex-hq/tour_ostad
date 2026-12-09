'use client';

import { useState } from 'react';
import { useRouter } from 'next/navigation';
import { Tour } from '@/lib/types';
import { api } from '@/lib/api-client';
import { StyledDropdown } from '@/components/styled-dropdown';
import { useLanguage } from '@/components/language-provider';

export function BookingFlow({ tour }: { tour: Tour }) {
  const { t } = useLanguage(); const router = useRouter(); const [step, setStep] = useState(1); const [busy, setBusy] = useState(false); const [error, setError] = useState(''); const [counts, setCounts] = useState({ adult: 2, child: 1, infant: 0 });
  const total = counts.adult * tour.departures[0].prices.adult + counts.child * tour.departures[0].prices.child;
  async function hold() { setBusy(true); setError(''); try { const booking = await api.createHold({ departureId: tour.departures[0].id, participants: counts, contact: { name: 'Guest traveller', email: 'guest@example.com', mobile: '+880' } }); router.push(`/checkout/${booking.id}`); } catch { setError('We could not hold those seats. Please refresh availability and try again.'); } finally { setBusy(false); } }
  return <section className="booking-card"><div className="stepper"><span className={step >= 1 ? 'active' : ''}>1 {t('Details')}</span><span className={step >= 2 ? 'active' : ''}>2 {t('Review')}</span><span className={step >= 3 ? 'active' : ''}>3 {t('Payment')}</span></div>{step === 1 && <><h2>{t('Reserve your story')}</h2><p>{t('Choose your group size. Your seats will be held for 15 minutes at the next step.')}</p><div className="count-grid">{(['adult', 'child', 'infant'] as const).map((type) => <StyledDropdown key={type} label={t(type)} value={String(counts[type])} onChange={(value) => setCounts({ ...counts, [type]: Number(value) })} options={['0', '1', '2', '3', '4']} />)}</div><button className="primary-button full" onClick={() => setStep(2)}>{t('Review booking')}</button></>}{step === 2 && <><h2>{t('Check the details')}</h2><div className="price-breakdown"><span>{counts.adult} {t('adults')} + {counts.child} {t('children')}</span><strong>৳ {total.toLocaleString()}</strong><small>{t('Server total will be confirmed when the hold is created.')}</small></div>{error && <p className="form-error">{t(error)}</p>}<div className="button-row"><button className="soft-button" onClick={() => setStep(1)}>{t('Back')}</button><button className="primary-button" onClick={hold} disabled={busy}>{busy ? t('Holding seats...') : t('Hold seats for 15 minutes')}</button></div></>}</section>;
}
