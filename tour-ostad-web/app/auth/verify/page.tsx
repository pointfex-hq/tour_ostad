'use client';

import Link from 'next/link';
import { AccountRecovery } from '@/components/account-recovery';
import { useLanguage } from '@/components/language-provider';
import { USE_MOCK_API } from '@/lib/runtime-mode';

export default function VerifyPage() {
  if (!USE_MOCK_API) {
    return <AccountRecovery verify />;
  }

  return <DemoPage />;
}

function DemoPage() {
  const { t } = useLanguage();
  return (
    <section className="page-shell">
      <div className="account-card">
        <div className="eyebrow">{t('Email verification')}</div>
        <h1>{t('Check your inbox.')}</h1>
        <p>
          {t(
            'Your verification link is single-use and time-limited. When the backend is connected, this page will validate the token and expose a resend action for expired links.',
          )}
        </p>
        <span className="status">{t('Waiting for verification')}</span>
        <p>
          <Link className="text-link" href="/auth/login">
            {t('Return to sign in')}
          </Link>
        </p>
      </div>
    </section>
  );
}
