'use client';

import { useEffect, useState } from 'react';
import styles from './auth-feedback.module.css';
import type { AuthFeedbackState } from '@/lib/auth-feedback';

const RATE_LIMIT_NOTICE_DURATION_MS = 2 * 60 * 1000;

export function AuthFeedback({
  feedback,
  translate,
}: {
  feedback: AuthFeedbackState | null;
  translate: (message: string) => string;
}) {
  const [dismissedFeedback, setDismissedFeedback] = useState<AuthFeedbackState | null>(null);

  useEffect(() => {
    if (feedback?.code !== 'RATE_LIMITED') return;
    const timer = window.setTimeout(
      () => setDismissedFeedback(feedback),
      RATE_LIMIT_NOTICE_DURATION_MS,
    );
    return () => window.clearTimeout(timer);
  }, [feedback]);

  if (!feedback || dismissedFeedback === feedback) return null;

  return (
    <div
      className={`${styles.feedback} ${feedback.kind === 'error' ? styles.error : styles.success}`}
      role={feedback.kind === 'error' ? 'alert' : 'status'}
      aria-live={feedback.kind === 'error' ? 'assertive' : 'polite'}
    >
      <strong>{translate(feedback.title)}</strong>
      <p>{translate(feedback.message)}</p>
      {feedback.fields && feedback.fields.length > 0 && (
        <ul>
          {feedback.fields.map((field) => (
            <li key={`${field.name}:${field.message}`}>
              <b>{translate(field.name)}:</b> {translate(field.message)}
            </li>
          ))}
        </ul>
      )}
      {feedback.code && feedback.code !== 'RATE_LIMITED' && (
        <small>{translate('Error code')}: {feedback.code}</small>
      )}
      {feedback.referenceId && feedback.code !== 'RATE_LIMITED' && (
        <small>{translate('Reference ID')}: {feedback.referenceId}</small>
      )}
    </div>
  );
}
