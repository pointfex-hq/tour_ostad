'use client';

import Link from 'next/link';
import { useLanguage } from '@/components/language-provider';

export default function NotFound() {
  const { t } = useLanguage();
  return (
    <section className="page-shell">
      <div className="empty-state">
        <div className="big-icon">✦</div>
        <h1>{t('That path wandered off.')}</h1>
        <p>{t('We could not find the page you requested.')}</p>
        <Link className="primary-button" href="/">
          {t('Back to discover')}
        </Link>
      </div>
    </section>
  );
}
