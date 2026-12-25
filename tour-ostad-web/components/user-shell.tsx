'use client';

import Link from 'next/link';
import { usePathname } from 'next/navigation';
import { useState } from 'react';
import type { ReactNode } from 'react';
import { useLanguage } from '@/components/language-provider';
import { logoutUser } from '@/lib/user-auth';

const workspaceNav = [
  ['▦', 'Overview', '/account'],
  ['✦', 'Explore tours', '/account/tours'],
  ['▤', 'My bookings', '/account/bookings'],
  ['৳', 'Payment history', '/account/payments'],
  ['◷', 'Tour history', '/account/history'],
  ['♥', 'Saved tours', '/account/saved'],
] as const;

const accountNav = [['⚙', 'Settings & profile', '/account/settings']] as const;

export function UserShell({
  children,
  title,
  subtitle,
  eyebrow = 'Traveller Hub',
  heroAction,
}: {
  children: ReactNode;
  title: string;
  subtitle?: string;
  eyebrow?: string;
  heroAction?: ReactNode;
}) {
  const pathname = usePathname();
  const { t } = useLanguage();
  const [sidebarCollapsed, setSidebarCollapsed] = useState(false);

  return (
    <section
      className="dashboard-shell"
      data-sidebar-collapsed={sidebarCollapsed}
    >
      <aside id="user-navigation" className="side-nav">
        <div className="side-nav-header">
          <h5>{t('My Workspace')}</h5>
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
        {workspaceNav.map(([icon, label, href]) => (
          <Link
            className={pathname === href ? 'active' : ''}
            href={href}
            key={href}
            title={sidebarCollapsed ? t(label) : undefined}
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
            className={pathname === href ? 'active' : ''}
            href={href}
            key={href}
            title={sidebarCollapsed ? t(label) : undefined}
          >
            <span className="side-nav-icon" aria-hidden="true">
              {icon}
            </span>
            <span>{t(label)}</span>
          </Link>
        ))}

        <h5>{t('Explore')}</h5>
        <Link href="/" title={sidebarCollapsed ? t('Main website ↗') : undefined}>
          <span className="side-nav-icon" aria-hidden="true">
            ↗
          </span>
          <span>{t('Main website ↗')}</span>
        </Link>
        <Link
          href="/custom-tour"
          title={sidebarCollapsed ? t('Plan a custom tour') : undefined}
        >
          <span className="side-nav-icon" aria-hidden="true">
            ✎
          </span>
          <span>{t('Plan a custom tour')}</span>
        </Link>
        <button
          type="button"
          className="side-nav-signout"
          title={sidebarCollapsed ? t('Sign out') : undefined}
          onClick={() => void logoutUser()}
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
              <i aria-hidden="true" /> {eyebrow}
            </span>
            <h1>{title}</h1>
            {subtitle && <p>{subtitle}</p>}
          </div>
          {heroAction && <div className="admin-hero-actions">{heroAction}</div>}
        </div>
        {children}
      </div>
    </section>
  );
}
