import { AccountRecovery } from '@/components/account-recovery';
import Link from 'next/link';
export default function VerifyPage() {
  return process.env.NEXT_PUBLIC_USE_MOCK_API === 'false' ? <AccountRecovery verify /> : <DemoPage />;
}
function DemoPage() { return <section className="page-shell"><div className="account-card"><div className="eyebrow">Email verification</div><h1>Check your inbox.</h1><p>Your verification link is single-use and time-limited. When the backend is connected, this page will validate the token and expose a resend action for expired links.</p><span className="status">Waiting for verification</span><p><Link className="text-link" href="/auth/login">Return to sign in</Link></p></div></section>; }
