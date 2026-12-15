'use client';
import { useState, type FormEvent } from 'react';
import { apiFetch, type ApiError } from '@/lib/api-client';

export default function StaffSetup() {
  const [message, setMessage] = useState('');
  async function submit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    const password = new FormData(event.currentTarget).get('password');
    const token = new URLSearchParams(window.location.search).get('token');
    try {
      await apiFetch('/auth/staff-setup', { method: 'POST', body: JSON.stringify({ token, password }) });
      window.location.replace('/auth/login');
    } catch (err) { setMessage((err as ApiError)?.error?.message ?? 'Staff setup failed.'); }
  }
  return <form className="account-card" onSubmit={submit}><h1>Set up your staff account</h1>
    <label>New password <input name="password" type="password" minLength={8} maxLength={128} autoComplete="new-password" required /></label>
    <button>Activate account</button><p role="status">{message}</p></form>;
}
