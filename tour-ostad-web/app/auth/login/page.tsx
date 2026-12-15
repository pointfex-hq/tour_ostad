'use client';
import Link from 'next/link';
import { FormEvent, useRef, useState } from 'react';
import { apiFetch, type ApiError } from '@/lib/api-client';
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
  const [visible, setVisible] = useState(false);
  const [busy, setBusy] = useState(false);
  const [message, setMessage] = useState('');
  const submitting = useRef(false);

  async function submit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    if (submitting.current) return;
    const data = Object.fromEntries(new FormData(event.currentTarget));
    const email = String(data.email || '').trim();

    submitting.current = true;
    setBusy(true);
    setMessage('');
    try {
      await apiFetch('/auth/login', {
        method: 'POST',
        body: JSON.stringify(data),
      });
      const current = readStore<UserProfile>(
        USER_STORE_KEYS.profile,
        DEFAULT_USER_PROFILE,
      );
      writeStore(USER_STORE_KEYS.profile, {
        ...current,
        email: email || current.email,
      });
      window.localStorage.setItem(USER_STORE_KEYS.session, 'active');
      window.location.assign('/account');
    } catch (error) {
      setMessage(
        (error as ApiError)?.error?.message ||
          'We could not process your request. Please try again.',
      );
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
        onInput={(event) =>
          (event.target as HTMLInputElement).setCustomValidity('')
        }
        onInvalid={(event) => {
          const field = event.target as HTMLInputElement;
          field.setCustomValidity(
            t(
              field.validity.typeMismatch
                ? 'Enter a valid email address.'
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
        <label>
          {t('Password')}
          <input
            required
            name="password"
            type={visible ? 'text' : 'password'}
            autoComplete="current-password"
            placeholder={t('Enter your password')}
          />
        </label>

        <button
          className="text-link"
          type="button"
          aria-pressed={visible}
          onClick={() => setVisible(!visible)}
        >
          {t(visible ? 'Hide password' : 'Show password')}
        </button>
        {message && <p role="status">{t(message)}</p>}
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
