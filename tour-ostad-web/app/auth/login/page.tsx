'use client';
import Link from 'next/link';
import { FormEvent, useRef, useState } from 'react';
import { apiFetch } from '@/lib/api-client';
import { AuthFeedback } from '@/components/auth-feedback';
import { PasswordInput } from '@/components/password-input';
import { getAuthErrorFeedback, type AuthFeedbackState } from '@/lib/auth-feedback';
import { workspacePathForRoles } from '@/lib/role-routing';
import type { User } from '@/lib/types';
import { useAuthCopy } from '@/components/auth-copy';
import {
  DEFAULT_USER_PROFILE,
  readStore,
  USER_STORE_KEYS,
  writeStore,
  type UserProfile,
} from '@/lib/user-store';
import styles from './form.module.css';

export default function AuthPage() {
  const t = useAuthCopy();
  const [busy, setBusy] = useState(false);
  const [feedback, setFeedback] = useState<AuthFeedbackState | null>(null);
  const submitting = useRef(false);

  async function submit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    if (submitting.current) return;
    const data = Object.fromEntries(new FormData(event.currentTarget));

    submitting.current = true;
    setBusy(true);
    setFeedback(null);
    try {
      await apiFetch('/auth/login', {
        method: 'POST',
        body: JSON.stringify(data),
        forceLive: true,
      });
      const user = await apiFetch<User>('/me', { forceLive: true });
      const workspace = workspacePathForRoles([user.role]);
      if (workspace !== '/account') {
        window.location.assign(workspace ?? '/auth/login');
        return;
      }

      const current = readStore<UserProfile>(
        USER_STORE_KEYS.profile,
        DEFAULT_USER_PROFILE,
      );
      writeStore(USER_STORE_KEYS.profile, {
        ...current,
        email: user.email || current.email,
      });
      window.localStorage.setItem(USER_STORE_KEYS.session, 'active');
      window.location.assign('/account');
    } catch (error) {
      setFeedback(getAuthErrorFeedback(error, 'sign-in'));
    } finally {
      submitting.current = false;
      setBusy(false);
    }
  }

  return (
    <section className={styles.scene}>
      <div className={styles.intro}>
        <h1>{t('Welcome back.')}</h1>
        <p>{t('Your next journey through Bangladesh starts here.')}</p>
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
                : field.validity.tooShort
                  ? 'Password must be at least 8 characters.'
                : 'Please complete this field.',
            ),
          );
        }}
      >
        <h2>{t('Sign in to Tour Ostad')}</h2>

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
          autoComplete="current-password"
          placeholder={t('Enter your password')}
        />
        <Link className="text-link" href="/auth/reset-password">
          {t('Forgot password?')}
        </Link>
        <AuthFeedback feedback={feedback} translate={t} />
        <button disabled={busy} className="primary-button">
          {t(busy ? 'Please wait…' : 'Sign in')}
        </button>
        <Link className="text-link" href="/auth/register">
          {t('New here? Create an account')}
        </Link>
      </form>
    </section>
  );
}
