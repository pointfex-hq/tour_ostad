'use client';

import { useLanguage } from '@/components/language-provider';

const questions = [
  'What is included in a Tour Ostad trip?',
  'Can I book as a guest?',
  'How does payment work?',
  'What happens if I need to cancel?',
  'How do I change participant details?',
];

export default function FaqPage() {
  const { t } = useLanguage();
  return (
    <section className="page-shell">
      <div className="page-heading">
        <div className="eyebrow">{t('Good questions')}</div>
        <h1>{t('Before you go.')}</h1>
        <p>{t('Everything you need to feel ready for the road.')}</p>
      </div>
      <div className="account-card">
        {questions.map((question, index) => (
          <details key={question} open={index === 0}>
            <summary>
              {t(question)} <span>+</span>
            </summary>
            <p>
              {t(
                'Each tour page shows inclusions, exclusions, payment terms, cancellation policy, and exact next steps before confirmation.',
              )}
            </p>
          </details>
        ))}
      </div>
    </section>
  );
}
