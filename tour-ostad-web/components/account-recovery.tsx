'use client';
import { useEffect, useState, type FormEvent } from 'react';
import Link from 'next/link';
import { apiFetch, type ApiError } from '@/lib/api-client';
import { PasswordInput } from '@/components/password-input';

export function AccountRecovery({ verify }: { verify?: boolean }) {
  const [token, setToken] = useState<string | null>(null);
  const [message, setMessage] = useState('');
  const [busy, setBusy] = useState(false);
  useEffect(() => { setToken(new URLSearchParams(location.search).get('token') ?? ''); }, []);
  async function submit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    const fields = Object.fromEntries(new FormData(event.currentTarget));
    const endpoint = verify ? (token ? 'verify-email' : 'resend-verification') : (token ? 'reset-password' : 'forgot-password');
    setBusy(true);
    try {
      const result = await apiFetch<{ emailChanged?: boolean; email?: string }>(
        `/auth/${endpoint}`,
        { method: 'POST', body: JSON.stringify(token ? { ...fields, token } : fields) },
      );
      setMessage(token ? (verify
        ? result.emailChanged
          ? `Email verified. Sign in with ${result.email} and your current password.`
          : 'Email verified. You can now sign in.'
        : 'Password changed. Sign in with your new password.')
        : 'If your account is eligible, the email has been queued.');
    } catch (err) { setMessage((err as ApiError)?.error?.message ?? 'Request failed. Please try again.'); }
    finally { setBusy(false); }
  }
  return <section className="page-shell"><form className="account-card" onSubmit={submit}>
    <h1>{verify ? 'Verify your email' : 'Password recovery'}</h1>
    {token === '' && <label>Email address <input type="email" name="email" required autoComplete="email" /></label>}
    {token && !verify && <PasswordInput label="New password" name="password" required minLength={8} maxLength={128} autoComplete="new-password" />}
    <button disabled={busy || token === null}>{token ? (verify ? 'Verify email' : 'Set password') : 'Send link'}</button>
    <p role="status">{message}</p><Link href="/auth/login">Return to sign in</Link>
    {verify && token && <p><a href="/auth/verify">Request a new verification link</a></p>}
  </form></section>;
}
