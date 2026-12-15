'use client';

import Link from 'next/link';
import { usePathname } from 'next/navigation';
import { useEffect, useState } from 'react';
import { useLanguage } from '@/components/language-provider';
import { logoutUser } from '@/lib/user-auth';
import {
  DEFAULT_USER_PROFILE,
  getInitials,
  readStore,
  STORE_EVENT,
  USER_STORE_KEYS,
  type UserProfile,
} from '@/lib/user-store';
import '@/app/admin/workspace.css';
import '@/app/admin/analytics.css';
import './account.css';

export default function AccountLayout({
  children,
}: {
  children: React.ReactNode;
}) {
  const pathname = usePathname();
  const { language, setLanguage, t } = useLanguage();
  const [openPath, setOpenPath] = useState<string | null>(null);
  const [profile, setProfile] = useState<UserProfile>(DEFAULT_USER_PROFILE);

  const open = openPath === pathname;
  useEffect(() => {
    const sync = () =>
      setProfile(readStore(USER_STORE_KEYS.profile, DEFAULT_USER_PROFILE));
    sync();
    window.addEventListener(STORE_EVENT, sync);
    window.addEventListener('storage', sync);
    return () => {
      window.removeEventListener(STORE_EVENT, sync);
      window.removeEventListener('storage', sync);
    };
  }, []);

  useEffect(() => {
    if (!open) return;

    const previousBodyOverflow = document.body.style.overflow;
    const previousRootOverflow = document.documentElement.style.overflow;
    document.body.style.overflow = 'hidden';
    document.documentElement.style.overflow = 'hidden';
    return () => {
      document.body.style.overflow = previousBodyOverflow;
      document.documentElement.style.overflow = previousRootOverflow;
    };
  }, [open]);

  function handleNavToggle() {
    setOpenPath(open ? null : pathname);
  }

  return (
    <div className="admin-workspace user-workspace" data-open={open}>
      <header className="workspace-bar">
        <Link className="workspace-bar-brand" href="/account">
          <img src="/assets/Logo.png" alt="" />
          <span>
            Tour <b>Ostad</b>
          </span>
          <span className="workspace-bar-pill">{t('Traveller Hub')}</span>
        </Link>

        <button
          type="button"
          className="workspace-nav-btn"
          aria-expanded={open}
          aria-controls="user-navigation"
          aria-label={t(open ? 'Close' : 'Navigation')}
          onClick={handleNavToggle}
        >
          <span aria-hidden="true">☰</span>
          <span className="workspace-nav-label">{t('Navigation')}</span>
        </button>

        <div className="workspace-bar-right">
          <button
            type="button"
            className="workspace-lang-toggle"
            aria-label={t('Switch language')}
            onClick={() => setLanguage(language === 'en' ? 'bn' : 'en')}
          >
            <span className={language === 'en' ? 'is-active' : ''}>EN</span>
            <i aria-hidden="true">/</i>
            <span className={language === 'bn' ? 'is-active' : ''}>বাং</span>
            <b aria-hidden="true">⌄</b>
          </button>

          <Link className="workspace-live-link" href="/">
            {t('Main website ↗')}
          </Link>

          <details key={pathname}>
            <summary>
              <span className="admin-avatar-chip" aria-hidden="true">
                {profile.avatarUrl ? (
                  <img src={profile.avatarUrl} alt="" />
                ) : (
                  getInitials(profile.fullName)
                )}
              </span>
              <span>{profile.fullName}</span>
            </summary>
            <div className="profile-links">
              <div className="profile-links-head">
                <strong>{profile.fullName}</strong>
                <small>{t(profile.memberTier)}</small>
              </div>
              <Link href="/account/settings">{t('My profile & settings')}</Link>
              <Link href="/account/bookings">{t('My bookings')}</Link>
              <Link href="/account/payments">{t('Payment history')}</Link>
              <Link href="/">{t('Main website ↗')}</Link>
              <button
                type="button"
                className="is-danger"
                onClick={() => void logoutUser()}
              >
                {t('Sign out')}
              </button>
            </div>
          </details>
        </div>
      </header>
      {open && (
        <button
          type="button"
          className="user-nav-backdrop"
          aria-label={t('Close')}
          onClick={() => setOpenPath(null)}
        />
      )}
      {children}
    </div>
  );
}
