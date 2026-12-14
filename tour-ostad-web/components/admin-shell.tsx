'use client';

import Link from 'next/link';
import { usePathname } from 'next/navigation';

const adminNav = [
  ['Overview', '/admin'],
  ['Bookings', '/admin/bookings'],
  ['Tours and departures', '/admin/tours'],
  ['Participants', '/admin/participants'],
  ['Content and CMS', '/admin/cms'],
  ['Staff and guides', '/admin/staff'],
  ['Reports', '/admin/reports'],
  ['Settings', '/admin/settings'],
  ['Custom requests', '/admin/custom-tours'],
] as const;

export function AdminShell({
  children,
  title,
  subtitle,
}: {
  children: React.ReactNode;
  title: string;
  subtitle?: string;
}) {
  const pathname = usePathname();
  return (
    <section className="dashboard-shell">
      <aside className="side-nav">
        <Link className="brand" href="/">
          <img src="/assets/Logo.png" alt="" /> Tour <b>Ostad</b>
        </Link>
        <h5>Workspace</h5>
        {adminNav.slice(0, 4).map(([label, href]) => (
          <Link
            className={pathname === href ? 'active' : ''}
            href={href}
            key={href}
          >
            {label}
          </Link>
        ))}
        <h5>Manage</h5>
        {adminNav.slice(4).map(([label, href]) => (
          <Link
            className={pathname === href ? 'active' : ''}
            href={href}
            key={href}
          >
            {label}
          </Link>
        ))}
      </aside>
      <div className="dash-main">
        <div className="admin-page-heading">
          <div>
            <div className="eyebrow">Tour Ostad admin</div>
            <h1>{title}</h1>
            {subtitle && <p className="dash-sub">{subtitle}</p>}
          </div>
          <Link className="outline-button" href="/">
            View website
          </Link>
        </div>
        {children}
      </div>
    </section>
  );
}

export function AdminTable({ children }: { children: React.ReactNode }) {
  return (
    <div className="admin-table-wrap">
      <table className="admin-table">{children}</table>
    </div>
  );
}
