'use client';

import { FormEvent, useState } from 'react';
import { useLanguage } from '@/components/language-provider';

export default function GuestLookupPage() {
  const { t } = useLanguage();
  const [found, setFound] = useState(false);

  function submit(e: FormEvent) {
    e.preventDefault();
    setFound(true);
  }

  return (
    <section className="page-shell">
      <form className="account-card" onSubmit={submit}>
        <div className="eyebrow">{t('Guest booking')}</div>
        <h1>{t('Find your booking.')}</h1>
        <p>
          {t(
            'Use the booking reference and the email used at checkout. The backend must rate-limit this lookup and return a short-lived access token.',
          )}
        </p>
        <label className="form-field">
          <span>{t('Booking reference')}</span>
          <input required placeholder="TO-2618" />
        </label>
        <label className="form-field">
          <span>{t('Email address')}</span>
          <input required type="email" />
        </label>
        {found ? (
          <p className="status">
            {t(
              'Demo lookup complete. Connect POST /api/v1/bookings/guest-lookup for real results.',
            )}
          </p>
        ) : (
          <button className="primary-button full" type="submit">
            {t('Look up booking')}
          </button>
        )}
      </form>
    </section>
  );
}
