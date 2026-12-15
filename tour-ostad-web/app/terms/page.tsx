'use client';

import { useLanguage } from '@/components/language-provider';

export default function TermsPage() {
  const { t } = useLanguage();
  return (
    <section className="page-shell">
      <div className="page-heading">
        <div className="eyebrow">{t('The fine print, made human')}</div>
        <h1>{t('Terms and policies')}</h1>
        <p>{t('Clear expectations make better trips.')}</p>
      </div>
      <div className="account-card" style={{ maxWidth: 900 }}>
        <h2>{t('Booking and payment')}</h2>
        <p>
          {t(
            'Prices are shown in BDT. Your seat is held for a limited window during checkout. Payment is confirmed only after server-side verification.',
          )}
        </p>
        <h2>{t('Cancellation and refund')}</h2>
        <p>
          {t(
            'Eligibility and estimated refund amounts are shown before confirmation. Final handling follows the policy attached to your departure.',
          )}
        </p>
        <h2>{t('Privacy')}</h2>
        <p>
          {t(
            'We collect only the information needed to operate your booking and support your trip. Sensitive participant information is restricted by role.',
          )}
        </p>
      </div>
    </section>
  );
}
