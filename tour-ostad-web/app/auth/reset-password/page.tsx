'use client';
import { AccountRecovery } from '@/components/account-recovery';
import { FormEvent, useState } from 'react';
export default function ResetPasswordPage() {
  return process.env.NEXT_PUBLIC_USE_MOCK_API === 'false' ? <AccountRecovery /> : <DemoPage />;
}
function DemoPage() { const [sent, setSent] = useState(false); function submit(e: FormEvent) { e.preventDefault(); setSent(true); } return <section className="page-shell"><form className="account-card" onSubmit={submit}><div className="eyebrow">Password recovery</div><h1>Make a fresh start.</h1><p>Request a time-limited reset link or submit a reset token from your email.</p><label className="form-field"><span>Email address</span><input required type="email" /></label>{sent ? <p className="status">If an account exists, a reset link is on its way.</p> : <button className="primary-button full" type="submit">Send reset link</button>}</form></section>; }
