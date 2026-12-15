'use client';

import Link from 'next/link';
import { usePathname } from 'next/navigation';
import { useEffect, useState, useSyncExternalStore } from 'react';
import { apiFetch } from '@/lib/api-client';
import { useLanguage } from '@/components/language-provider';
import {
  DEFAULT_ADMIN_NOTIFICATIONS,
  DEFAULT_ADMIN_PROFILE,
  getInitials,
  readStore,
  STORE_EVENT,
  STORE_KEYS,
  type AdminNotificationItem,
  type AdminProfileData,
} from '@/lib/admin-store';
import './workspace.css';

const narrow = () => window.matchMedia('(max-width: 950px)');
function subscribe(listener: () => void) {
  const query = narrow();
  query.addEventListener('change', listener);
  return () => query.removeEventListener('change', listener);
}

export default function AdminLayout({
  children,
}: {
  children: React.ReactNode;
}) {
  const pathname = usePathname();
  const { language, setLanguage, t } = useLanguage();
  const [openPath, setOpenPath] = useState<string | null>(null);
  const [desktopCollapsed, setDesktopCollapsed] = useState(false);
  const [profile, setProfile] = useState<AdminProfileData>(
    DEFAULT_ADMIN_PROFILE,
  );
  const [unreadCount, setUnreadCount] = useState(0);
  const [error, setError] = useState('');

  const open = openPath === pathname;
  const mobile = useSyncExternalStore(
    subscribe,
    () => narrow().matches,
    () => true,
  );

  useEffect(() => {
    const sync = () => {
      setProfile(readStore(STORE_KEYS.profile, DEFAULT_ADMIN_PROFILE));
      const notifs = readStore<AdminNotificationItem[]>(
        STORE_KEYS.notifications,
        DEFAULT_ADMIN_NOTIFICATIONS,
      );
      setUnreadCount(notifs.filter((n) => !n.dismissed && !n.read).length);
    };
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
      await apiFetch('/auth/logout', { method: 'POST' });
      location.assign('/auth/login');
    } catch {
      setError('Sign out failed. Please try again.');
    }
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
      className="admin-workspace"
      data-open={open}
      data-collapsed={!mobile && desktopCollapsed}
    >
      <header className="workspace-bar">
        <button
          type="button"
          className="workspace-nav-btn"
          aria-expanded={mobile ? open : !desktopCollapsed}
          aria-controls="admin-navigation"
          onClick={handleNavToggle}
        >
          <span aria-hidden="true">☰</span> {t('Navigation')}
        </button>

        <Link className="workspace-bar-brand" href="/admin">
          <img src="/assets/Logo.png" alt="" />
          <span>
            Tour <b>Ostad</b>
          </span>
          <span className="workspace-bar-pill">{t('Admin Console')}</span>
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
          <Link
            className="workspace-notif-btn"
            href="/admin/notifications"
            aria-label={`${t('Admin notifications')} (${unreadCount})`}
          >
            <span aria-hidden="true">◌</span>
            <span className="workspace-notif-label">{t('Alerts')}</span>
            {unreadCount > 0 && (
              <span className="workspace-notif-dot">{unreadCount}</span>
            )}
          </Link>
          <Link className="workspace-live-link" href="/">
            {t('View live site ↗')}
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
                <small>{profile.profession}</small>
              </div>
              <Link href="/admin/profile">{t('Admin profile')}</Link>
              <Link href="/admin/settings">{t('Payment & settings')}</Link>
              <Link href="/staff">{t('Open staff panel ↗')}</Link>
              <button type="button" className="is-danger" onClick={logout}>
                {t('Sign out')}
              </button>
            </div>
          </details>
        </div>
      </header>
      {error && (
        <p role="alert" className="admin-toast is-error" style={{ margin: 16 }}>
          {error}
        </p>
      )}
      {children}
    </div>
  );
}
