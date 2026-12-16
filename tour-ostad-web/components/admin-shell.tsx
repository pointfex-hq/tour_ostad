'use client';

import Link from 'next/link';
import { usePathname } from 'next/navigation';
import { useEffect, useState, type ReactNode } from 'react';
import { useLanguage } from '@/components/language-provider';
import { useAdminLogout } from '@/components/admin-logout-context';
import {
  DEFAULT_ADMIN_NOTIFICATIONS,
  readStore,
  STORE_EVENT,
  STORE_KEYS,
  type AdminNotificationItem,
} from '@/lib/admin-store';

const operationsNav = [
  ['▦', 'Overview', '/admin'],
  ['◌', 'Notifications', '/admin/notifications'],
  ['✉', 'Contact inquiries', '/admin/contact-inquiries'],
  ['▤', 'Bookings', '/admin/bookings'],
  ['✦', 'Tours & departures', '/admin/tours'],
  ['◇', 'Checkpoint monitoring', '/admin/checkpoints'],
  ['♧', 'Participants', '/admin/participants'],
  ['✎', 'Custom requests', '/admin/custom-tours'],
] as const;

const managementNav = [
  ['❖', 'Content & CMS', '/admin/cms'],
  ['◈', 'Staff & guides', '/admin/staff'],
  ['◷', 'Tour history', '/admin/history'],
  ['↗', 'Reports', '/admin/reports'],
] as const;

const accountNav = [
  ['⚙', 'Settings', '/admin/settings'],
  ['●', 'Admin profile', '/admin/profile'],
] as const;

export function AdminShell({
  children,
  title,
  subtitle,
  eyebrow = 'Tour Ostad Admin Console',
  heroAction,
}: {
  children: ReactNode;
  title: string;
  subtitle?: string;
  eyebrow?: string;
  heroAction?: ReactNode;
}) {
  const pathname = usePathname();
  const { t, localizeDigits } = useLanguage();
  const [unreadCount, setUnreadCount] = useState(0);
  const [sidebarCollapsed, setSidebarCollapsed] = useState(false);
  const logout = useAdminLogout();

  useEffect(() => {
    const sync = () => {
      const list = readStore<AdminNotificationItem[]>(
        STORE_KEYS.notifications,
        DEFAULT_ADMIN_NOTIFICATIONS,
      );
      setUnreadCount(list.filter((n) => !n.dismissed && !n.read).length);
    };
    sync();
    window.addEventListener(STORE_EVENT, sync);
    window.addEventListener('storage', sync);
    return () => {
      window.removeEventListener(STORE_EVENT, sync);
      window.removeEventListener('storage', sync);
    };
  }, []);

  function isActive(href: string) {
    if (href === '/admin/tours' && pathname.startsWith('/admin/departures/')) {
      return true;
    }
    if (
      href === '/admin/settings'
      && (pathname === href || pathname.startsWith(`${href}/`))
    ) {
      return true;
    }
    return pathname === href;
  }

  return (
    <section
      className="dashboard-shell"
      data-sidebar-collapsed={sidebarCollapsed}
    >
      <aside id="admin-navigation" className="side-nav">
        <div className="side-nav-header">
          <h5>{t('Operations')}</h5>
          <button
            type="button"
            className="side-nav-toggle"
            aria-label={t(
              sidebarCollapsed ? 'Expand navigation' : 'Collapse navigation',
            )}
            aria-expanded={!sidebarCollapsed}
            onClick={() => setSidebarCollapsed((collapsed) => !collapsed)}
          >
            <span aria-hidden="true">{sidebarCollapsed ? '›' : '‹'}</span>
          </button>
        </div>
        {operationsNav.map(([icon, label, href]) => (
          <Link
            className={isActive(href) ? 'active' : ''}
            href={href}
            key={href}
          >
            <span className="side-nav-icon" aria-hidden="true">
              {icon}
            </span>
            <span style={{ flex: 1 }}>{t(label)}</span>
            {href === '/admin/notifications' && unreadCount > 0 && (
              <span className="side-nav-count">
                {localizeDigits(unreadCount)}
              </span>
            )}
          </Link>
        ))}

        <h5>{t('Management')}</h5>
        {managementNav.map(([icon, label, href]) => (
          <Link
            className={isActive(href) ? 'active' : ''}
            href={href}
            key={href}
          >
            <span className="side-nav-icon" aria-hidden="true">
              {icon}
            </span>
            <span>{t(label)}</span>
          </Link>
        ))}

        <h5>{t('Account')}</h5>
        {accountNav.map(([icon, label, href]) => (
          <Link
            className={isActive(href) ? 'active' : ''}
            href={href}
            key={href}
          >
            <span className="side-nav-icon" aria-hidden="true">
              {icon}
            </span>
            <span>{t(label)}</span>
          </Link>
        ))}
        <button
          type="button"
          className="side-nav-signout"
          title={sidebarCollapsed ? t('Sign out') : undefined}
          onClick={() => void logout()}
        >
          <span className="side-nav-icon" aria-hidden="true">
            ↪
          </span>
          <span>{t('Sign out')}</span>
        </button>
      </aside>

      <div className="dash-main">
        <div className="admin-hero">
          <div className="admin-hero-copy">
            <span className="admin-hero-badge">
              <i aria-hidden="true" /> {t(eyebrow)}
            </span>
            <h1>{t(title)}</h1>
            {subtitle && <p>{t(subtitle)}</p>}
          </div>
          {heroAction && <div className="admin-hero-actions">{heroAction}</div>}
        </div>
        {children}
      </div>
    </section>
  );
}

export function AdminTable({ children }: { children: ReactNode }) {
  return (
    <div className="admin-table-wrap">
      <table className="admin-table">{children}</table>
    </div>
  );
}
