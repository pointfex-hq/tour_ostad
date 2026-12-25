'use client';

import Link from 'next/link';
import { usePathname } from 'next/navigation';
import { useState } from 'react';
import { apiFetch } from '@/lib/api-client';
import { useLanguage } from '@/components/language-provider';
import {
  useCompanyBrandLogo,
  useCompanyBrandName,
} from '@/components/company-branding-provider';
import './staff-layout.css';

const links = [
  ['▦', 'Dashboard', '/staff'],
  ['✓', 'Departure checklist', '/staff/checklist'],
  ['♧', 'Travellers', '/staff/manifest'],
  ['◷', 'Tour itinerary', '/staff/itinerary'],
  ['◇', 'Checkpoint management', '/staff/checkpoints'],
  ['!', 'Incident reports', '/staff/incidents'],
  ['◌', 'Notifications', '/staff/notifications'],
  ['⚙', 'Profile & settings', '/staff/profile'],
] as const;

export default function StaffLayout({
  children,
}: {
  children: React.ReactNode;
}) {
  const pathname = usePathname();
  const { language, setLanguage, t } = useLanguage();
  const brandLogoUrl = useCompanyBrandLogo();
  const brandName = useCompanyBrandName();
  const [compact, setCompact] = useState(false);
  const [open, setOpen] = useState(false);
  const [signOutError, setSignOutError] = useState('');

  const toggleLanguage = () => setLanguage(language === 'en' ? 'bn' : 'en');

  const activeLink =
    links.find(([, , href]) => pathname === href) ??
    (pathname === '/staff/settings' ? links[links.length - 1] : links[0]);

  async function signOut() {
    try {
      await apiFetch('/auth/logout', { method: 'POST' });
      window.location.assign('/auth/login');
    } catch {
      setSignOutError(t('Sign out failed. Please try again.'));
    }
  }

  return (
    <div className={compact ? 'staff-workspace compact' : 'staff-workspace'}>
      <header className="staff-mobile-bar">
        <button
          type="button"
          aria-expanded={open}
          aria-controls="staff-navigation"
          onClick={() => setOpen(!open)}
        >
          ☰ {t('Menu')}
        </button>
        <span>{t('Tour Ostad staff')}</span>
      </header>
      <aside
        id="staff-navigation"
        className={open ? 'staff-sidebar open' : 'staff-sidebar'}
      >
        <Link
          className="staff-brand"
          href="/staff"
          onClick={() => setOpen(false)}
        >
          <img src={brandLogoUrl} alt="" />
          {brandName} <small>{t('Staff workspace')}</small>
        </Link>
        <button
          type="button"
          className="collapse-staff"
          aria-label={compact ? t('Expand sidebar') : t('Collapse sidebar')}
          onClick={() => setCompact(!compact)}
        >
          {compact ? '→' : t('Collapse sidebar')}
        </button>
        <nav aria-label={t('Staff navigation')}>
          {links.map(([icon, label, href]) => {
            const translated = t(label);
            const isActive =
              pathname === href ||
              (href === '/staff/profile' && pathname === '/staff/settings');
            return (
              <Link
                key={label}
                aria-label={translated}
                title={translated}
                href={href}
                className={isActive ? 'active' : ''}
                onClick={() => setOpen(false)}
              >
                <span aria-hidden="true">{icon}</span>
                <b>{translated}</b>
              </Link>
            );
          })}
        </nav>
        {signOutError && <p role="alert">{signOutError}</p>}
        <button className="staff-exit" type="button" onClick={signOut}>
          {t('Sign out')}
        </button>
      </aside>
      <div className="staff-workspace-content">
        <div className="staff-topbar">
          <div className="staff-topbar-crumb">
            <span className="staff-topbar-dot" aria-hidden="true" />
            <span>{t('Staff workspace')}</span>
            <i aria-hidden="true">/</i>
            <strong>{t(activeLink[1])}</strong>
          </div>

          <button
            type="button"
            className="staff-lang-toggle"
            aria-label={t('Switch language')}
            onClick={toggleLanguage}
          >
            <span
              className={
                language === 'en' ? 'staff-lang-opt is-active' : 'staff-lang-opt'
              }
            >
              EN
            </span>
            <i aria-hidden="true">/</i>
            <span
              className={
                language === 'bn' ? 'staff-lang-opt is-active' : 'staff-lang-opt'
              }
            >
              বাং
            </span>
            <b aria-hidden="true">⌄</b>
          </button>
        </div>
        {children}
      </div>
    </div>
  );
}
