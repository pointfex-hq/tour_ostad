'use client';
import Link from 'next/link';
import { FormEvent, useRef, useState } from 'react';
import { apiFetch } from '@/lib/api-client';
import { AuthFeedback } from '@/components/auth-feedback';
import { PasswordInput } from '@/components/password-input';
import { getAuthErrorFeedback, type AuthFeedbackState } from '@/lib/auth-feedback';
import { useAuthCopy } from '@/components/auth-copy';
import styles from './form.module.css';

export default function AuthPage() {
  const t = useAuthCopy();
  const [busy, setBusy] = useState(false);
  const [feedback, setFeedback] = useState<AuthFeedbackState | null>(null);
  const submitting = useRef(false);

  async function submit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    if (submitting.current) return;
    const form = event.currentTarget;
    const data = Object.fromEntries(new FormData(form));
    if (data.password !== data.confirmPassword) {
      setFeedback({
        kind: 'error',
        title: 'Passwords do not match',
        message: 'Enter the same password in both password fields.',
      });
      return;
    }
    delete data.confirmPassword;
    submitting.current = true;
    setBusy(true);
    setFeedback(null);
    try {
      await apiFetch('/auth/register', {
        method: 'POST',
        body: JSON.stringify(data),
        forceLive: true,
      });
      form.reset();
      setFeedback({
        kind: 'success',
        title: 'Account created',
        message: 'Your account is awaiting email verification. Check your inbox for the verification link before signing in.',
      });
    } catch (error) {
      setFeedback(getAuthErrorFeedback(error, 'register'));
    } finally {
      submitting.current = false;
      setBusy(false);
    }
  }

  return (
    <section className={styles.scene}>
      <div className={styles.intro}>
        <h1>{t('Make room for more.')}</h1>
        <p>{t('Create an account for faster booking and easy trip updates.')}</p>
      </div>
      <form
        className={styles.card}
        onSubmit={submit}
        onInput={(event) => {
          if (event.target instanceof HTMLInputElement) event.target.setCustomValidity('');
          setFeedback(null);
        }}
        onInvalid={(event) => {
          const field = event.target as HTMLInputElement;
          field.setCustomValidity(
            t(
              field.validity.typeMismatch
                ? 'Enter a valid email address.'
                : field.validity.patternMismatch
                  ? 'Enter a valid Bangladesh mobile number.'
                  : field.validity.tooShort
                    ? 'Password must be at least 8 characters.'
                : 'Please complete this field.',
            ),
          );
        }}
      >
        <h2>{t('Create an account')}</h2>
        <label>
          {t('Full name')}
          <input
            required
            name="name"
            autoComplete="name"
            placeholder={t('e.g. Sifat Rahman')}
          />
        </label>
        <label>
          {t('Mobile number')}
          <input
            required
            name="mobile"
            type="tel"
            autoComplete="tel"
            pattern="(?:\+?88)?01[3-9][0-9]{8}"
            placeholder={t('e.g. +8801712345678')}
          />
        </label>
        <label>
          {t('Email address')}
          <input
            required
            name="email"
            type="email"
            autoComplete="email"
            placeholder={t('e.g. you@example.com')}
          />
        </label>
        <PasswordInput
          label="Password"
          translateText={t}
          required
          name="password"
          autoComplete="new-password"
          minLength={8}
          maxLength={128}
          placeholder={t('Create a strong password')}
        />
        <PasswordInput
          label="Confirm password"
          translateText={t}
          required
          name="confirmPassword"
          autoComplete="new-password"
          minLength={8}
          maxLength={128}
          placeholder={t('Re-enter your password')}
        />
        <AuthFeedback feedback={feedback} translate={t} />
        <button disabled={busy} className="primary-button">
          {t(busy ? 'Please wait…' : 'Create my account')}
        </button>
        <Link className="text-link" href="/auth/login">
          {t('Already have an account? Sign in')}
        </Link>
      </form>
    </section>
  );
}
