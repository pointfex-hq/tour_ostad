'use client';

import Link from 'next/link';
import { CheckpointManager } from '@/components/checkpoint-manager';
import { useLanguage } from '@/components/language-provider';

export default function StaffCheckpointsPage() {
  const { t } = useLanguage();
  return (
    <section className="page-shell staff-page">
      <div className="page-heading">
        <Link className="staff-back-link" href="/staff">
          <span className="staff-back-arrow" aria-hidden="true">
            ←
          </span>
          <span>{t('Back to dashboard')}</span>
        </Link>
        <div className="eyebrow">{t('Checkpoint management')}</div>
        <h1>{t('Move the day forward.')}</h1>
        <p>
          {t(
            'Add or update checkpoints so guests, coordinators, and admins share the same trip status.',
          )}
        </p>
      </div>
      <CheckpointManager mode="staff" />
    </section>
  );
}
