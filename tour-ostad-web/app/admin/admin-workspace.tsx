'use client';

import Link from 'next/link';
import { usePathname } from 'next/navigation';
import { useEffect, useState, useSyncExternalStore } from 'react';
import { apiFetch } from '@/lib/api-client';
import { useLanguage } from '@/components/language-provider';
import {
  useCompanyBrandLogo,
  useCompanyBrandName,
} from '@/components/company-branding-provider';
import { AdminLogoutProvider } from '@/components/admin-logout-context';
import { USE_MOCK_API } from '@/lib/runtime-mode';
import {
  ACCOUNT_PROFILE_UPDATED_EVENT,
  DEFAULT_ADMIN_NOTIFICATIONS,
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
  const brandLogoUrl = useCompanyBrandLogo();
  const brandName = useCompanyBrandName();
  const [openPath, setOpenPath] = useState<string | null>(null);
  const [profile, setProfile] = useState<AdminProfileData>(
    {
      fullName: 'Admin',
      profession: '',
      email: '',
      phone: '',
      officeLocation: '',
      bio: '',
      avatarUrl: '',
      twoFactorEnabled: false,
      passwordLastChanged: 'Not recorded',
    },
  );
  const [alertCount, setAlertCount] = useState(0);
  const [error, setError] = useState('');

  const open = openPath === pathname;
  const mobile = useSyncExternalStore(
    subscribe,
    () => narrow().matches,
    () => true,
  );

  useEffect(() => {
    if (!open || !mobile) return;

    const previousBodyOverflow = document.body.style.overflow;
    const previousRootOverflow = document.documentElement.style.overflow;
    document.body.style.overflow = 'hidden';
    document.documentElement.style.overflow = 'hidden';
    return () => {
      document.body.style.overflow = previousBodyOverflow;
      document.documentElement.style.overflow = previousRootOverflow;
    };
  }, [open, mobile]);

  useEffect(() => {
    const loadProfile = async () => {
      try {
        const account = await apiFetch<{ name: string; profession?: string; avatarUrl?: string }>('/me', { forceLive: true });
        setProfile((current) => ({
          ...current,
          fullName: account.name,
          profession: account.profession ?? '',
          avatarUrl: account.avatarUrl ?? '',
        }));
      } catch {
        setError('Could not load the admin account profile.');
      }
    };
    const syncDemoNotifications = () => {
      const notifs = readStore<AdminNotificationItem[]>(
        STORE_KEYS.notifications,
        DEFAULT_ADMIN_NOTIFICATIONS,
      );
      setAlertCount(notifs.filter((n) => !n.dismissed && !n.read).length);
    };
    void loadProfile();
    if (USE_MOCK_API) {
      syncDemoNotifications();
      window.addEventListener(STORE_EVENT, syncDemoNotifications);
      window.addEventListener('storage', syncDemoNotifications);
    } else {
      void apiFetch<Array<{ id: string }>>('/admin/notifications?status=Failed&page=1&pageSize=100', { forceLive: true })
        .then((failed) => setAlertCount(failed.length))
        .catch(() => setError('Could not load notification delivery status.'));
    }
    window.addEventListener(ACCOUNT_PROFILE_UPDATED_EVENT, loadProfile);
    return () => {
      window.removeEventListener(STORE_EVENT, syncDemoNotifications);
      window.removeEventListener('storage', syncDemoNotifications);
      window.removeEventListener(ACCOUNT_PROFILE_UPDATED_EVENT, loadProfile);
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
    setOpenPath(open ? null : pathname);
  }

  return (
    <AdminLogoutProvider logout={logout}>
      <div className="admin-workspace" data-open={open}>
        <header className="workspace-bar">
          <Link className="workspace-bar-brand" href="/admin">
            <img src={brandLogoUrl} alt="" />
            <span>{brandName}</span>
            <span className="workspace-bar-pill">{t('Admin Console')}</span>
          </Link>

          <button
            type="button"
            className="workspace-nav-btn"
            aria-expanded={open}
            aria-controls="admin-navigation"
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
              <span className={language === 'bn' ? 'is-active' : ''}>
                বাং
              </span>
              <b aria-hidden="true">⌄</b>
            </button>
            <Link
              className="workspace-notif-btn"
              href="/admin/notifications"
              aria-label={`${t('Admin notifications')} (${alertCount})`}
            >
              <span aria-hidden="true">◌</span>
              <span className="workspace-notif-label">{t('Alerts')}</span>
              {alertCount > 0 && (
                <span className="workspace-notif-dot">{alertCount >= 100 ? '99+' : alertCount}</span>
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
                <button type="button" className="is-danger" onClick={logout}>
                  {t('Sign out')}
                </button>
              </div>
            </details>
          </div>
        </header>
        {open && (
          <button
            type="button"
            className="admin-nav-backdrop"
            aria-label={t('Close')}
            onClick={() => setOpenPath(null)}
          />
        )}
        {error && (
          <p role="alert" className="admin-toast is-error" style={{ margin: 16 }}>
            {error}
          </p>
        )}
        {children}
      </div>
    </AdminLogoutProvider>
  );
}
