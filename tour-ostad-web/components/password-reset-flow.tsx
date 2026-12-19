'use client';

import Link from 'next/link';
import { useEffect, useRef, useState, type FormEvent } from 'react';
import { AuthFeedback } from '@/components/auth-feedback';
import { PasswordInput } from '@/components/password-input';
import { useAuthCopy } from '@/components/auth-copy';
import { apiFetch } from '@/lib/api-client';
import { getAuthErrorFeedback, type AuthFeedbackState } from '@/lib/auth-feedback';
import styles from './password-reset-flow.module.css';

type ResetStep = 'request' | 'verify' | 'reset' | 'complete';

export function PasswordResetFlow() {
  const t = useAuthCopy();
  const [step, setStep] = useState<ResetStep>('request');
  const [email, setEmail] = useState('');
  const [otp, setOtp] = useState('');
  const [resetToken, setResetToken] = useState('');
  const [busy, setBusy] = useState(false);
  const [feedback, setFeedback] = useState<AuthFeedbackState | null>(null);
  const submitting = useRef(false);

  useEffect(() => {
    const url = new URL(window.location.href);
    const legacyToken = url.searchParams.get('token');
    if (!legacyToken) return;
    setResetToken(legacyToken);
    setStep('reset');
    url.searchParams.delete('token');
    window.history.replaceState(null, '', url);
  }, []);

  async function requestCode(address: string) {
    if (submitting.current) return;
    submitting.current = true;
    setBusy(true);
    setFeedback(null);
    try {
      await apiFetch('/auth/forgot-password', {
        method: 'POST',
        body: JSON.stringify({ email: address }),
        forceLive: true,
      });
      setEmail(address);
      setOtp('');
      setStep('verify');
      setFeedback({
        kind: 'success',
        title: 'Request received',
        message: 'If this email belongs to an account, we will send a one-time code shortly. Check your inbox and spam folder. For an unverified account, completing the reset also verifies your email.',
      });
    } catch (error) {
      setFeedback(getAuthErrorFeedback(error, 'password-reset'));
    } finally {
      submitting.current = false;
      setBusy(false);
    }
  }

  async function submitRequest(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    const data = new FormData(event.currentTarget);
    const address = String(data.get('email') || '').trim();
    await requestCode(address);
  }

  async function submitOtp(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    if (submitting.current) return;
    submitting.current = true;
    setBusy(true);
    setFeedback(null);
    try {
      const result = await apiFetch<{ verified: boolean; token: string }>(
        '/auth/verify-password-reset-otp',
        {
          method: 'POST',
          body: JSON.stringify({ email, code: otp }),
          forceLive: true,
        },
      );
      setResetToken(result.token);
      setStep('reset');
      setFeedback({
        kind: 'success',
        title: 'Code verified',
        message: 'Choose a new password for your account.',
      });
    } catch (error) {
      setFeedback(getAuthErrorFeedback(error, 'password-reset'));
    } finally {
      submitting.current = false;
      setBusy(false);
    }
  }

  async function submitPassword(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    if (submitting.current) return;
    const data = new FormData(event.currentTarget);
    const password = String(data.get('password') || '');
    const confirmPassword = String(data.get('confirmPassword') || '');
    if (password !== confirmPassword) {
      setFeedback({
        kind: 'error',
        title: 'Passwords do not match',
        message: 'Enter the same password in both password fields.',
      });
      return;
    }
    if (!resetToken) {
      setFeedback({
        kind: 'error',
        title: 'Reset session expired',
        message: 'Request a new verification code and try again.',
      });
      setStep('request');
      return;
    }

    submitting.current = true;
    setBusy(true);
    setFeedback(null);
    try {
      await apiFetch('/auth/reset-password', {
        method: 'POST',
        body: JSON.stringify({ token: resetToken, password }),
        forceLive: true,
      });
      setResetToken('');
      setStep('complete');
      setFeedback({
        kind: 'success',
        title: 'Password updated',
        message: 'Your password has been changed. Sign in with your new password.',
      });
    } catch (error) {
      setFeedback(getAuthErrorFeedback(error, 'password-reset'));
    } finally {
      submitting.current = false;
      setBusy(false);
    }
  }

  return (
    <section className="page-shell">
      <form
        className={`account-card ${styles.card}`}
        onSubmit={
          step === 'request'
            ? submitRequest
            : step === 'verify'
              ? submitOtp
              : step === 'reset'
                ? submitPassword
                : (event) => event.preventDefault()
        }
        onInput={(event) => {
          if (event.target instanceof HTMLInputElement) event.target.setCustomValidity('');
          setFeedback(null);
        }}
        onInvalid={(event) => {
          if (!(event.target instanceof HTMLInputElement)) return;
          event.target.setCustomValidity(
            event.target.validity.typeMismatch
              ? t('Enter a valid email address.')
              : event.target.validity.patternMismatch
                ? t('Enter the 6-digit verification code.')
                : event.target.validity.tooShort
                  ? t('Password must be at least 8 characters.')
                  : t('Please complete this field.'),
          );
        }}
      >
        <div className="eyebrow">{t('Password recovery')}</div>
        <h1>{t(step === 'request' ? 'Reset your password' : step === 'verify' ? 'Verify your code' : step === 'reset' ? 'Choose a new password' : 'Password updated')}</h1>

        {step === 'request' && (
          <>
            <p>{t('Enter the email address on your account. We will email a one-time verification code.')}</p>
            <label className="form-field">
              <span>{t('Email address')}</span>
              <input
                required
                type="email"
                name="email"
                autoComplete="email"
                value={email}
                onChange={(event) => setEmail(event.target.value)}
                placeholder={t('e.g. you@example.com')}
              />
            </label>
            <AuthFeedback feedback={feedback} translate={t} />
            <button className="primary-button full" type="submit" disabled={busy}>
              {t(busy ? 'Please wait…' : 'Send verification code')}
            </button>
          </>
        )}

        {step === 'verify' && (
          <>
            <p>{t('Enter the one-time code sent to')} <strong>{email}</strong>. {t("If it doesn't arrive, check the address and request another code.")}</p>
            <label className="form-field">
              <span>{t('6-digit verification code')}</span>
              <input
                required
                name="code"
                type="text"
                inputMode="numeric"
                autoComplete="one-time-code"
                pattern="[0-9]{6}"
                minLength={6}
                maxLength={6}
                value={otp}
                onChange={(event) => setOtp(event.target.value.replace(/\D/g, '').slice(0, 6))}
                placeholder="000000"
              />
            </label>
            <p className={styles.hint}>{t('The code expires in 10 minutes. You can request a new code if needed.')}</p>
            <AuthFeedback feedback={feedback} translate={t} />
            <div className={styles.actions}>
              <button className="primary-button" type="submit" disabled={busy || otp.length !== 6}>
                {t(busy ? 'Please wait…' : 'Verify code')}
              </button>
              <button
                className="soft-button"
                type="button"
                disabled={busy}
                onClick={() => requestCode(email)}
              >
                {t('Resend code')}
              </button>
              <button
                className={styles.textButton}
                type="button"
                disabled={busy}
                onClick={() => {
                  setStep('request');
                  setFeedback(null);
                }}
              >
                {t('Change email')}
              </button>
            </div>
          </>
        )}

        {step === 'reset' && (
          <>
            <p>{t('Your code is verified. Enter and confirm your new password.')}</p>
            <PasswordInput
              label="New password"
              translateText={t}
              required
              name="password"
              autoComplete="new-password"
              minLength={8}
              maxLength={128}
              placeholder={t('Create a strong password')}
            />
            <PasswordInput
              label="Confirm new password"
              translateText={t}
              required
              name="confirmPassword"
              autoComplete="new-password"
              minLength={8}
              maxLength={128}
              placeholder={t('Re-enter your password')}
            />
            <p className={styles.hint}>{t('Use at least 8 characters.')}</p>
            <AuthFeedback feedback={feedback} translate={t} />
            <button className="primary-button full" type="submit" disabled={busy}>
              {t(busy ? 'Please wait…' : 'Update password')}
            </button>
          </>
        )}

        {step === 'complete' && (
          <>
            <AuthFeedback feedback={feedback} translate={t} />
            <Link className="primary-button full" href="/auth/login">
              {t('Return to sign in')}
            </Link>
          </>
        )}

        {step !== 'complete' && (
          <Link className="text-link" href="/auth/login">
            {t('Return to sign in')}
          </Link>
        )}
      </form>
    </section>
  );
}
