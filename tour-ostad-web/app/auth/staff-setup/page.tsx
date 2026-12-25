'use client';
import { useState, type FormEvent } from 'react';
import { apiFetch, type ApiError } from '@/lib/api-client';
import { PasswordInput } from '@/components/password-input';

export default function StaffSetup() {
  const [message, setMessage] = useState('');
  const [busy, setBusy] = useState(false);
  async function submit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    if (busy) return;
    setBusy(true);
    const password = new FormData(event.currentTarget).get('password');
    const token = new URLSearchParams(window.location.search).get('token');
    try {
      await apiFetch('/auth/staff-setup', {
        method: 'POST',
        body: JSON.stringify({ token, password }),
        forceLive: true,
      });
      window.location.replace('/auth/login');
    } catch (err) {
      setMessage((err as ApiError)?.error?.message ?? 'Staff setup failed.');
    } finally {
      setBusy(false);
    }
  }
  return <form className="account-card" onSubmit={submit}><h1>Set up your staff account</h1>
    <PasswordInput label="New password" name="password" minLength={8} maxLength={128} autoComplete="new-password" required />
    <button className="primary-button full" type="submit" disabled={busy} aria-busy={busy}>
      {busy ? 'Activating account…' : 'Activate account'}
    </button>
    <p role="status">{message}</p></form>;
}
