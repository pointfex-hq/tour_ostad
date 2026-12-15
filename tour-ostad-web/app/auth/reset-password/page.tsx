'use client';

import { FormEvent, useState } from 'react';
import { AccountRecovery } from '@/components/account-recovery';
import { useLanguage } from '@/components/language-provider';

export default function ResetPasswordPage() {
  if (process.env.NEXT_PUBLIC_USE_MOCK_API === 'false') {
    return <AccountRecovery />;
  }

  return <DemoPage />;
}

function DemoPage() {
  const { t } = useLanguage();
  const [sent, setSent] = useState(false);

  function submit(e: FormEvent) {
    e.preventDefault();
    setSent(true);
  }

  return (
    <section className="page-shell">
      <form className="account-card" onSubmit={submit}>
        <div className="eyebrow">{t('Password recovery')}</div>
        <h1>{t('Make a fresh start.')}</h1>
        <p>
          {t(
            'Request a time-limited reset link or submit a reset token from your email.',
          )}
        </p>
        <label className="form-field">
          <span>{t('Email address')}</span>
          <input required type="email" />
        </label>
        {sent ? (
          <p className="status">
            {t('If an account exists, a reset link is on its way.')}
          </p>
        ) : (
          <button className="primary-button full" type="submit">
            {t('Send reset link')}
          </button>
        )}
      </form>
    </section>
  );
}
