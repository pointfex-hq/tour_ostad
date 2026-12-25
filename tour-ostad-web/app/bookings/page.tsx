'use client';

import Link from 'next/link';
import { demoBooking } from '@/lib/mock-data';
import { useLanguage } from '@/components/language-provider';

export default function BookingsPage() {
  const { t, localizeDigits } = useLanguage();
  return (
    <section className="page-shell">
      <div className="page-heading">
        <div className="eyebrow">{t('Your journeys')}</div>
        <h1>{t('My bookings.')}</h1>
        <p>{t('Keep every booking, status, payment, and receipt in one place.')}</p>
      </div>
      <div className="panel">
        <div className="departure-row">
          <div>
            <b>{t(demoBooking.tour.title)}</b>
            <br />
            <span>
              {demoBooking.reference} · {localizeDigits(demoBooking.departure.date)}
            </span>
          </div>
          <span className="status">{t(demoBooking.status)}</span>
          <Link className="text-link" href={`/checkout/${demoBooking.id}`}>
            {t('Open')}
          </Link>
        </div>
      </div>
    </section>
  );
}
