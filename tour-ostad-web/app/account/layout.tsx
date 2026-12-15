'use client';

import Link from 'next/link';
import { usePathname } from 'next/navigation';
import { useEffect, useState, useSyncExternalStore } from 'react';
import { apiFetch } from '@/lib/api-client';
import { useLanguage } from '@/components/language-provider';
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

const narrow = () => window.matchMedia('(max-width: 950px)');
function subscribe(listener: () => void) {
  const query = narrow();
  query.addEventListener('change', listener);
  return () => query.removeEventListener('change', listener);
}

export default function AccountLayout({
  children,
}: {
  children: React.ReactNode;
}) {
  const pathname = usePathname();
  const { language, setLanguage, t } = useLanguage();
  const [openPath, setOpenPath] = useState<string | null>(null);
  const [desktopCollapsed, setDesktopCollapsed] = useState(false);
  const [profile, setProfile] = useState<UserProfile>(DEFAULT_USER_PROFILE);

  const open = openPath === pathname;
  const mobile = useSyncExternalStore(
    subscribe,
    () => narrow().matches,
    () => true,
  );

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

  async function logout() {
    try {
      window.localStorage.removeItem(USER_STORE_KEYS.session);
      await apiFetch('/auth/logout', { method: 'POST' });
    } catch {
      // continue to login
    }
    window.location.assign('/auth/login');
  }

  function handleNavToggle() {
    if (mobile) {
      setOpenPath(open ? null : pathname);
    } else {
      setDesktopCollapsed((prev) => !prev);
    }
  }

  return (
    <div
      className="admin-workspace user-workspace"
      data-open={open}
      data-collapsed={!mobile && desktopCollapsed}
    >
      <header className="workspace-bar">
        <button
          type="button"
          className="workspace-nav-btn"
          aria-expanded={mobile ? open : !desktopCollapsed}
          aria-controls="user-navigation"
          onClick={handleNavToggle}
        >
          <span aria-hidden="true">☰</span> {t('Navigation')}
        </button>

        <Link className="workspace-bar-brand" href="/account">
          <img src="/assets/Logo.png" alt="" />
          <span>
            Tour <b>Ostad</b>
          </span>
          <span className="workspace-bar-pill">{t('Traveller Hub')}</span>
        </Link>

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
              <button type="button" className="is-danger" onClick={logout}>
                {t('Sign out')}
              </button>
            </div>
          </details>
        </div>
      </header>
      {children}
    </div>
  );
}
