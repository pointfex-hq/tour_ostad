'use client';

import Link from 'next/link';
import { usePathname } from 'next/navigation';
import { useState } from 'react';
import { apiFetch } from '@/lib/api-client';
import './staff-layout.css';

const links = [
  ['▦', 'Dashboard', '/staff'],
  ['✓', 'Departure checklist', '/staff/checkpoints'],
  ['♧', 'Travellers', '/staff/manifest'],
  ['◷', 'Tour itinerary', '/staff/checkpoints'],
  ['◇', 'Checkpoint management', '/staff/checkpoints'],
  ['!', 'Incident reports', '/staff/incidents'],
  ['◌', 'Notifications', '/account'],
  ['⚙', 'Profile', '/account'],
] as const;

export default function StaffLayout({ children }: { children: React.ReactNode }) {
  const pathname = usePathname();
  const [open, setOpen] = useState(false);
  const [signOutError, setSignOutError] = useState('');
  async function signOut() {
    try {
      await apiFetch('/auth/logout', { method: 'POST' });
      window.location.assign('/auth/login');
    } catch {
      setSignOutError('Sign out failed. Please try again.');
    }
  }
  return <div className="staff-workspace">
    <header className="staff-mobile-bar"><button type="button" aria-expanded={open} aria-controls="staff-navigation" onClick={() => setOpen(!open)}>☰ Menu</button><span>Tour Ostad staff</span></header>
    <aside id="staff-navigation" className={open ? 'staff-sidebar open' : 'staff-sidebar'}>
      <Link className="staff-brand" href="/staff" onClick={() => setOpen(false)}><img src="/assets/Logo.png" alt="" />Tour Ostad <small>Staff workspace</small></Link>
      <nav aria-label="Staff navigation">{links.map(([icon, label, href]) => <Link key={label} href={href} className={pathname === href && (label === 'Dashboard' || label === 'Checkpoint management' || label === 'Travellers' || label === 'Incident reports') ? 'active' : ''} onClick={() => setOpen(false)}><span aria-hidden="true">{icon}</span>{label}</Link>)}</nav>
      {signOutError && <p role="alert">{signOutError}</p>}
      <button className="staff-exit" type="button" onClick={signOut}>Sign out</button>
    </aside>
    <div className="staff-workspace-content">{children}</div>
  </div>;
}
