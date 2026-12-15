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
    if (data.password !== data.confirmPassword) {
      setMessage('Passwords must match.');
      return;
    }
    delete data.confirmPassword;
    submitting.current = true;
    setBusy(true);
    setMessage('');
    try {
      await apiFetch('/auth/register', {
        method: 'POST',
        body: JSON.stringify(data),
      });
      const current = readStore<UserProfile>(
        USER_STORE_KEYS.profile,
        DEFAULT_USER_PROFILE,
      );
      writeStore(USER_STORE_KEYS.profile, {
        ...current,
        fullName: String(data.name || '').trim() || current.fullName,
        mobile: String(data.mobile || '').trim() || current.mobile,
        email: String(data.email || '').trim() || current.email,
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
        <h1>{t('Make room for more.')}</h1>
        <p>{t('Create an account for faster booking and easy trip updates.')}</p>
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
        <label>
          {t('Password')}
          <input
            required
            name="password"
            type={visible ? 'text' : 'password'}
            autoComplete="new-password"
            placeholder={t('Create a strong password')}
          />
        </label>
        <label>
          {t('Confirm password')}
          <input
            required
            name="confirmPassword"
            type={visible ? 'text' : 'password'}
            autoComplete="new-password"
            placeholder={t('Re-enter your password')}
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
          {t(busy ? 'Please wait…' : 'Create my account')}
        </button>
        <Link className="text-link" href="/auth/login">
          {t('Already have an account? Sign in')}
        </Link>
      </form>
    </section>
  );
}
