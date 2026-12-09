'use client';
import Link from 'next/link';
import { FormEvent, useRef, useState } from 'react';
import { apiFetch, type ApiError } from '@/lib/api-client';
import styles from './form.module.css';

export default function AuthPage() {
  const [visible,setVisible] = useState(false);
  const [busy,setBusy] = useState(false);
  const [message,setMessage] = useState('');
  const submitting = useRef(false);
  async function submit(event:FormEvent<HTMLFormElement>) {
    event.preventDefault();
    if(submitting.current) return;
    const data = Object.fromEntries(new FormData(event.currentTarget));
    if(data.password !== data.confirmPassword) { setMessage('Passwords must match.'); return; }
    delete data.confirmPassword;
    submitting.current = true;
    setBusy(true);
    setMessage('');
    try {
      await apiFetch('/auth/register',{method:'POST',body:JSON.stringify(data)});
      if(process.env.NEXT_PUBLIC_USE_MOCK_API !== 'false') setMessage('Demo mode. Live authentication is available when the server is connected.');
      else setMessage('Check your email to verify your account.');
    } catch(error) {
      setMessage((error as ApiError)?.error?.message || 'We could not process your request. Please try again.');
    } finally { submitting.current=false; setBusy(false); }
  }
  return <section className={styles.scene}><div className={styles.intro}><h1>Make room for more.</h1><p>Create an account for faster booking and easy trip updates.</p></div>
    <form className={styles.card} onSubmit={submit}><h2>Create an account</h2>
      <label>Full name<input required name="name" autoComplete="name"/></label>
      <label>Mobile number<input required name="mobile" type="tel" autoComplete="tel"/></label>
      <label>Email address<input required name="email" type="email" autoComplete="email"/></label>
      <label>Password<input required name="password" type={visible?'text':'password'} autoComplete="new-password"/></label>
      <label>Confirm password<input required name="confirmPassword" type={visible?'text':'password'} autoComplete="new-password"/></label>
      <button className="text-link" type="button" aria-pressed={visible} onClick={() => setVisible(!visible)}>{visible?'Hide':'Show'} passwords</button>
      {message && <p role="status">{message}</p>}
      <button disabled={busy} className="primary-button">{busy?'Please wait…':'Create my account'}</button>
      <Link className="text-link" href="/auth/login">Already have an account? Sign in</Link>
    </form></section>;
}
