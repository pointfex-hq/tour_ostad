'use client';
import { DashboardAccess } from './dashboard-access';
import Link from 'next/link';
import { usePathname } from 'next/navigation';
import { useState } from 'react';
import { apiFetch } from '@/lib/api-client';
import './workspace.css';
export default function AdminLayout({
  children,
}: {
  children: React.ReactNode;
}) {
  const pathname = usePathname();
  const [openPath, setOpenPath] = useState<string | null>(null);
  const open = openPath === pathname;
  const [error, setError] = useState('');
  async function logout() {
    try {
      await apiFetch('/auth/logout', { method: 'POST' });
      location.assign('/auth/login');
    } catch {
      setError('Sign out failed. Please try again.');
    }
  }
  return (
    <div className="admin-workspace" data-open={open}>
      <header className="workspace-bar">
        <button
          className="outline-button"
          aria-expanded={open}
          onClick={() => setOpenPath(open ? null : pathname)}
        >
          Navigation
        </button>
        <details>
          <summary>Admin profile</summary>
          <Link href="/admin/settings">Settings</Link>
          <button onClick={logout}>Sign out</button>
        </details>
      </header>
      {error && <p role="alert">{error}</p>}
      {pathname === '/admin' || pathname.startsWith('/admin/departures/') ? (
        <DashboardAccess>{children}</DashboardAccess>
      ) : (
        children
      )}
    </div>
  );
}
