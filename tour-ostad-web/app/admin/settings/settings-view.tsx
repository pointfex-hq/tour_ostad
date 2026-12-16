'use client';

import Link from 'next/link';
import { type FormEvent, useEffect, useState } from 'react';
import { AdminShell } from '@/components/admin-shell';
import { PasswordInput } from '@/components/password-input';
import { StyledDropdown } from '@/components/styled-dropdown';
import { useLanguage } from '@/components/language-provider';
import { apiFetch } from '@/lib/api-client';
import { USE_MOCK_API } from '@/lib/runtime-mode';
import {
  DEFAULT_SETTINGS,
  readStore,
  STORE_KEYS,
  type AdminSettingsData,
} from '@/lib/admin-store';

type SslCommerzSettingsState = {
  configured: boolean;
  enabled: boolean;
  mode: 'Sandbox' | 'Live';
  storeId: string;
  updatedAt: string | null;
  encryptionKeyConfigured: boolean;
};

const DEFAULT_SSL_SETTINGS: SslCommerzSettingsState = {
  configured: false,
  enabled: false,
  mode: 'Sandbox',
  storeId: '',
  updatedAt: null,
  encryptionKeyConfigured: false,
};

type SettingsSection = 'payment' | 'company' | 'email' | 'workspace-keys';
type SettingsViewSection = SettingsSection | 'overview';

const settingsPages: Array<{
  section: SettingsSection;
  href: string;
  eyebrow: string;
  title: string;
  description: string;
}> = [
  {
    section: 'payment',
    href: '/admin/settings/payment',
    eyebrow: '01 · Payment gateway',
    title: 'SSLCommerz checkout configuration',
    description: 'Configure the payment gateway and merchant credentials.',
  },
  {
    section: 'company',
    href: '/admin/settings/company',
    eyebrow: '02 · Company & booking policy',
    title: 'Operational defaults',
    description: 'Manage company contact details and workspace defaults.',
  },
  {
    section: 'email',
    href: '/admin/settings/email',
    eyebrow: '03 · Email delivery',
    title: 'Gmail notifications',
    description: 'Configure booking, payment, account, and team emails.',
  },
  {
    section: 'workspace-keys',
    href: '/admin/settings/workspace-keys',
    eyebrow: '04 · Workspace access keys',
    title: 'Admin and staff workspace keys',
    description: 'Create or rotate legacy workspace API access keys.',
  },
];

function SettingsIcon({ section }: { section: SettingsSection }) {
  return (
    <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.8" aria-hidden="true">
      {section === 'payment' && (
        <>
          <rect x="3" y="5" width="18" height="14" rx="2.5" />
          <path d="M3 10h18M7 15h3" />
        </>
      )}
      {section === 'company' && (
        <>
          <path d="M3 21h18M5 21V7l7-4 7 4v14M9 21v-6h6v6" />
          <path d="M9 9h.01M15 9h.01M9 12h.01M15 12h.01" />
        </>
      )}
      {section === 'email' && (
        <>
          <rect x="3" y="5" width="18" height="14" rx="2.5" />
          <path d="m4 7 8 6 8-6" />
        </>
      )}
      {section === 'workspace-keys' && (
        <>
          <circle cx="8" cy="12" r="4" />
          <path d="M12 12h9m-3 0v3m-3-3v2" />
        </>
      )}
    </svg>
  );
}

export function AdminSettingsView({ section }: { section: SettingsViewSection }) {
  const { t } = useLanguage();
  const [settings, setSettings] = useState<AdminSettingsData>(DEFAULT_SETTINGS);
  const [paymentSettings, setPaymentSettings] = useState<SslCommerzSettingsState>(DEFAULT_SSL_SETTINGS);
  const [paymentSettingsLoaded, setPaymentSettingsLoaded] = useState(false);
  const [paymentSettingsAvailable, setPaymentSettingsAvailable] = useState(false);
  const [companySettingsLoaded, setCompanySettingsLoaded] = useState(false);
  const [storePassword, setStorePassword] = useState('');
  const [currentAdminPassword, setCurrentAdminPassword] = useState('');
  const [paymentError, setPaymentError] = useState('');
  const [companyError, setCompanyError] = useState('');
  const [companySettingsAvailable, setCompanySettingsAvailable] = useState(false);
  const [saving, setSaving] = useState(false);
  const [toast, setToast] = useState('');
  const [companyReload, setCompanyReload] = useState(0);

  useEffect(() => {
    let active = true;
    setToast('');
    setCurrentAdminPassword('');

    if (section === 'company') {
      setCompanySettingsLoaded(false);
      setCompanySettingsAvailable(false);
      setCompanyError('');
      if (USE_MOCK_API) {
        const stored = readStore<Partial<AdminSettingsData>>(STORE_KEYS.settings, {});
        setSettings({ ...DEFAULT_SETTINGS, ...stored });
        setCompanySettingsAvailable(true);
        setCompanySettingsLoaded(true);
      } else {
        apiFetch<AdminSettingsData>('/admin/settings/company', {
          forceLive: true,
          refreshSessionOnUnauthorized: true,
        })
          .then((result) => {
            if (!active) return;
            setSettings(result);
            setCompanySettingsAvailable(true);
            setCompanySettingsLoaded(true);
          })
          .catch((error: unknown) => {
            if (!active) return;
            setCompanyError(apiErrorMessage(error));
            setCompanySettingsLoaded(true);
          });
      }
    }

    if (section === 'payment') {
      setPaymentSettingsLoaded(false);
      setPaymentSettingsAvailable(false);
      setPaymentError('');
      apiFetch<SslCommerzSettingsState>('/admin/settings/sslcommerz', { forceLive: true })
        .then((result) => {
          if (!active) return;
          setPaymentSettings(result);
          setPaymentSettingsAvailable(true);
          setPaymentSettingsLoaded(true);
        })
        .catch((error: unknown) => {
          if (!active) return;
          setPaymentError(apiErrorMessage(error));
          setPaymentSettingsLoaded(true);
        });
    }

    return () => {
      active = false;
    };
  }, [section, companyReload]);

  function updateField<K extends keyof AdminSettingsData>(
    key: K,
    value: AdminSettingsData[K],
  ) {
    setSettings((prev) => ({ ...prev, [key]: value }));
    setToast('');
  }

  function updatePaymentSettings(update: Partial<SslCommerzSettingsState>) {
    setPaymentSettings((current) => ({ ...current, ...update }));
    setToast('');
  }

  async function savePayment(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    if (!currentAdminPassword) {
      setPaymentError('Enter your current admin password before saving settings.');
      return;
    }
    setSaving(true);
    setPaymentError('');
    setToast('');
    try {
      const saved = await apiFetch<SslCommerzSettingsState>('/admin/settings/sslcommerz', {
        method: 'PUT',
        forceLive: true,
        body: JSON.stringify({
          currentPassword: currentAdminPassword,
          enabled: paymentSettings.enabled,
          mode: paymentSettings.mode,
          storeId: paymentSettings.storeId,
          ...(storePassword ? { storePassword } : {}),
        }),
      });
      setPaymentSettings(saved);
      setPaymentSettingsAvailable(true);
      setStorePassword('');
      setCurrentAdminPassword('');
      setToast('SSLCommerz settings saved to the database.');
    } catch (error) {
      setPaymentError(apiErrorMessage(error));
    } finally {
      setSaving(false);
    }
  }

  async function saveCompany(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    if (!currentAdminPassword) {
      setCompanyError('Enter your current admin password before saving settings.');
      return;
    }
    if (USE_MOCK_API) {
      setCompanyError('Demo mode cannot verify Admin passwords, so company settings are read-only.');
      return;
    }
    setCompanyError('');
    setToast('');
    setSaving(true);
    try {
      const saved = await apiFetch<AdminSettingsData>('/admin/settings/company', {
        method: 'PUT',
        forceLive: true,
        refreshSessionOnUnauthorized: true,
        body: JSON.stringify({ ...settings, currentPassword: currentAdminPassword }),
      });
      setSettings(saved);
      setToast('Company defaults saved to MongoDB.');
      setCurrentAdminPassword('');
    } catch (error) {
      setCompanyError(apiErrorMessage(error));
    } finally {
      setSaving(false);
    }
  }

  async function handleReset() {
    if (!currentAdminPassword) {
      setCompanyError('Enter your current admin password before resetting settings.');
      return;
    }
    if (USE_MOCK_API) {
      setCompanyError('Demo mode cannot verify Admin passwords, so company settings are read-only.');
      return;
    }
    setCompanyError('');
    setToast('');
    setSaving(true);
    try {
      const saved = await apiFetch<AdminSettingsData>('/admin/settings/company', {
        method: 'PUT',
        forceLive: true,
        refreshSessionOnUnauthorized: true,
        body: JSON.stringify({ ...DEFAULT_SETTINGS, currentPassword: currentAdminPassword }),
      });
      setSettings(saved);
      setToast('Company defaults restored in MongoDB.');
      setCurrentAdminPassword('');
    } catch (error) {
      setCompanyError(apiErrorMessage(error));
    } finally {
      setSaving(false);
    }
  }

  const currentPage = settingsPages.find((item) => item.section === section);
  const title = currentPage?.title ?? 'Workspace settings';
  const eyebrow = currentPage?.eyebrow ?? 'Account settings';
  const subtitle = section === 'overview'
    ? 'Choose a settings area to configure.'
    : currentPage?.description;

  return (
    <AdminShell
      eyebrow={eyebrow}
      title={title}
      subtitle={subtitle}
      heroAction={
        section === 'overview' ? (
          <Link href="/admin/cms#hero-editor" className="admin-hero-cta">
            {t('Edit homepage hero')} <span aria-hidden="true">→</span>
          </Link>
        ) : section === 'payment' ? (
          <div className="admin-hero-stat">
            <strong>SSLCommerz</strong>
            <span>
              {paymentSettings.configured ? t(paymentSettings.mode) : t('Not configured')}
            </span>
          </div>
        ) : undefined
      }
    >
      {section === 'overview' ? (
        <div className="settings-overview-grid">
          {settingsPages.map((item) => (
            <article
              className="admin-card settings-overview-card"
              data-settings-section={item.section}
              key={item.section}
            >
              <div className="settings-overview-top">
                <span className="settings-category-icon">
                  <SettingsIcon section={item.section} />
                </span>
                <span className="admin-card-eyebrow">{t(item.eyebrow)}</span>
              </div>
              <div className="settings-overview-copy">
                <h2>{t(item.title)}</h2>
                <p>{t(item.description)}</p>
              </div>
              <Link href={item.href} className="settings-card-button">
                {t('Open settings')}
                <span aria-hidden="true">→</span>
              </Link>
            </article>
          ))}
        </div>
      ) : (
        <>
          <nav className="settings-section-nav" aria-label={t('Settings sections')}>
            <Link href="/admin/settings">{t('Workspace settings')}</Link>
            {settingsPages.map((item) => (
              <Link
                href={item.href}
                className={item.section === section ? 'is-active' : ''}
                aria-current={item.section === section ? 'page' : undefined}
                key={item.section}
              >
                {t(item.eyebrow)}
              </Link>
            ))}
          </nav>

          {toast && <p className="admin-toast" role="status">✓ {t(toast)}</p>}

          {section === 'payment' && (
            <form onSubmit={savePayment}>
              <section className="admin-card">
                <div className="admin-card-head">
                  <div>
                    <div className="admin-card-eyebrow">{t('01 · Payment gateway')}</div>
                    <h2>{t('SSLCommerz checkout configuration')}</h2>
                    <p>{t('Configure SSLCommerz as the exclusive checkout payment gateway.')}</p>
                  </div>
                  <span className="admin-badge is-teal">{t('✓ SSLCommerz Only')}</span>
                </div>

                {!paymentSettingsLoaded ? (
                  <p role="status">{t('Loading payment settings…')}</p>
                ) : (
                  <div className="settings-form-stack">
                    <label className="admin-switch-row">
                      <div>
                        <strong>{t('Enable SSLCommerz online checkout')}</strong>
                        <small>SSLCommerz · BDT</small>
                      </div>
                      <input
                        type="checkbox"
                        className="admin-switch"
                        checked={paymentSettings.enabled}
                        onChange={(event) => updatePaymentSettings({ enabled: event.target.checked })}
                      />
                    </label>

                    <div className="admin-form-grid">
                      <div className="admin-field admin-dropdown-field">
                        <span>{t('SSLCommerz environment')}</span>
                        <StyledDropdown
                          label="Environment"
                          value={paymentSettings.mode}
                          options={['Sandbox', 'Live']}
                          onChange={(value) => updatePaymentSettings({
                            mode: value === 'Live' ? 'Live' : 'Sandbox',
                          })}
                        />
                      </div>
                      <label className="admin-field">
                        <span>{t('SSLCommerz Store ID')}</span>
                        <input
                          value={paymentSettings.storeId}
                          placeholder="Your merchant Store ID"
                          autoComplete="off"
                          onChange={(event) => updatePaymentSettings({ storeId: event.target.value })}
                        />
                      </label>
                    </div>

                    <PasswordInput
                      label={t('SSLCommerz Store Password')}
                      labelClassName="admin-field"
                      value={storePassword}
                      placeholder={paymentSettings.configured
                        ? 'Leave blank to keep the saved password'
                        : 'Enter your Store Password'}
                      autoComplete="new-password"
                      onChange={(event) => setStorePassword(event.target.value)}
                    />
                    <p className="settings-note">
                      {paymentSettings.configured
                        ? t('Credentials are encrypted in the database. Leave the password blank to keep it unchanged. Keep settings unchanged while payment attempts are pending.')
                        : t('Enter the Store ID and Store Password provided in your SSLCommerz merchant account.')}
                    </p>
                    <PasswordInput
                      label={t('Current admin password')}
                      labelClassName="admin-field"
                      autoComplete="current-password"
                      required
                      value={currentAdminPassword}
                      onChange={(event) => setCurrentAdminPassword(event.target.value)}
                    />
                    {!paymentSettings.encryptionKeyConfigured && (
                      <p className="form-error" role="alert">
                        {t('Set PAYMENT_CREDENTIAL_ENCRYPTION_KEY on the server before saving payment credentials.')}
                      </p>
                    )}
                    {paymentError && <p className="form-error" role="alert">{t(paymentError)}</p>}
                    {paymentSettings.configured && (
                      <p className="settings-note" role="status">
                        {t('Credentials are stored securely; checkout connectivity has not been verified yet.')}
                      </p>
                    )}
                    <button
                      className="primary-button"
                      type="submit"
                      disabled={saving || !paymentSettingsAvailable}
                    >
                      {saving ? t('Saving settings...') : t('Save payment settings')}
                    </button>
                  </div>
                )}
              </section>
            </form>
          )}

          {section === 'company' && (
            <form className="settings-form-stack" onSubmit={saveCompany}>
              <section className="admin-card settings-form-stack">
                <div className="admin-card-head">
                  <div>
                    <div className="admin-card-eyebrow">{t('02 · Company & booking policy')}</div>
                    <h2>{t('Operational defaults')}</h2>
                    <p>{t(USE_MOCK_API
                      ? 'Demo mode cannot verify Admin passwords, so company settings are read-only.'
                      : 'Company details and the seat hold duration are stored in MongoDB and apply to future booking holds.')}</p>
                  </div>
                </div>
                {!companySettingsLoaded ? (
                  <p role="status">{t('Loading company settings…')}</p>
                ) : !companySettingsAvailable ? (
                  <div>
                    {companyError && <p className="form-error" role="alert">{t(companyError)}</p>}
                    <button
                      type="button"
                      className="soft-button"
                      onClick={() => setCompanyReload((value) => value + 1)}
                    >
                      {t('Retry')}
                    </button>
                  </div>
                ) : (
                  <>
                <div className="admin-form-grid">
                  <label className="admin-field">
                    <span>{t('Company name')}</span>
                    <input
                      value={settings.companyName}
                      placeholder="e.g. Tour Ostad"
                      onChange={(event) => updateField('companyName', event.target.value)}
                    />
                  </label>
                  <label className="admin-field">
                    <span>{t('Support email')}</span>
                    <input
                      type="email"
                      value={settings.supportEmail}
                      placeholder="e.g. support@tourostad.com"
                      onChange={(event) => updateField('supportEmail', event.target.value)}
                    />
                  </label>
                  <label className="admin-field">
                    <span>{t('Operations hotline')}</span>
                    <input
                      type="tel"
                      value={settings.supportPhone}
                      placeholder="e.g. +880 1712-345678"
                      onChange={(event) => updateField('supportPhone', event.target.value)}
                    />
                  </label>
                  <label className="admin-field">
                    <span>{t('Seat hold duration (minutes)')}</span>
                    <input
                      type="number"
                      min="5"
                      max="60"
                      value={settings.holdDurationMinutes}
                      placeholder="15"
                      onChange={(event) => updateField('holdDurationMinutes', Number(event.target.value))}
                    />
                  </label>
                  <label className="admin-field">
                    <span>{t('Default currency')}</span>
                    <input
                      value={settings.currency}
                      readOnly
                    />
                  </label>
                  <label className="admin-field">
                    <span>{t('Timezone')}</span>
                    <input
                      value={settings.timezone}
                      readOnly
                    />
                  </label>
                </div>
                <PasswordInput
                  label={t('Current admin password')}
                  labelClassName="admin-field"
                  autoComplete="current-password"
                  required
                  value={currentAdminPassword}
                  onChange={(event) => setCurrentAdminPassword(event.target.value)}
                />
                {companyError && <p className="form-error" role="alert">{t(companyError)}</p>}
                <div className="settings-actions">
                  <button type="submit" className="primary-button" disabled={saving}>{t(saving ? 'Saving settings...' : 'Save settings')}</button>
                  <button type="button" className="soft-button" disabled={saving} onClick={() => void handleReset()}>
                    {t('Reset defaults')}
                  </button>
                </div>
                  </>
                )}
              </section>
            </form>
          )}

          {section === 'email' && <EmailDeliverySettings />}
          {section === 'workspace-keys' && <WorkspaceKeysSettings />}
        </>
      )}
    </AdminShell>
  );
}

type EmailSettingsState = {
  configured: boolean;
  deliveryReady: boolean;
  encryptionKeyConfigured: boolean;
  senderEmail: string;
  updatedAt: string | null;
  pendingCount: number;
};

function apiErrorMessage(error: unknown): string {
  if (error && typeof error === 'object' && 'error' in error) {
    const detail = error.error;
    if (detail && typeof detail === 'object' && 'message' in detail && typeof detail.message === 'string') {
      return detail.message;
    }
  }
  return error instanceof Error ? error.message : 'The request failed.';
}

function EmailDeliverySettings() {
  const { t } = useLanguage();
  const mockFrontend = USE_MOCK_API;
  const [settings, setSettings] = useState<EmailSettingsState | null>(null);
  const [senderEmail, setSenderEmail] = useState('');
  const [appPassword, setAppPassword] = useState('');
  const [currentAdminPassword, setCurrentAdminPassword] = useState('');
  const [testRecipient, setTestRecipient] = useState('');
  const [busy, setBusy] = useState(false);
  const [loading, setLoading] = useState(true);
  const [message, setMessage] = useState('');

  useEffect(() => {
    let active = true;
    apiFetch<EmailSettingsState>('/admin/settings/email', { forceLive: true })
      .then((result) => {
        if (!active) return;
        setSettings(result);
        setSenderEmail(result.senderEmail);
      })
      .catch((error: unknown) => {
        if (active) setMessage(apiErrorMessage(error));
      })
      .finally(() => {
        if (active) setLoading(false);
      });
    return () => {
      active = false;
    };
  }, []);

  async function saveSettings(event: FormEvent) {
    event.preventDefault();
    if (!currentAdminPassword) {
      setMessage(t('Enter your current admin password before saving settings.'));
      return;
    }
    setBusy(true);
    setMessage('');
    try {
      const result = await apiFetch<EmailSettingsState>('/admin/settings/email', {
        method: 'PUT',
        body: JSON.stringify({
          currentPassword: currentAdminPassword,
          senderEmail,
          appPassword: appPassword || undefined,
        }),
        forceLive: true,
      });
      setSettings(result);
      setSenderEmail(result.senderEmail);
      setAppPassword('');
      setCurrentAdminPassword('');
      setMessage(t('Email settings saved. The app password is encrypted in MongoDB.'));
    } catch (error) {
      setMessage(apiErrorMessage(error));
    } finally {
      setBusy(false);
    }
  }

  async function sendTest() {
    setBusy(true);
    setMessage('');
    try {
      await apiFetch('/admin/settings/email/test', {
        method: 'POST',
        body: JSON.stringify({ to: testRecipient }),
        forceLive: true,
      });
      setMessage(t('Test email sent.'));
    } catch (error) {
      setMessage(apiErrorMessage(error));
    } finally {
      setBusy(false);
    }
  }

  async function deliverPending() {
    setBusy(true);
    setMessage('');
    try {
      const result = await apiFetch<{ sent: number; failed: number; skipped: boolean; pendingCount: number }>(
        '/admin/settings/email/deliver',
        { method: 'POST', forceLive: true },
      );
      setSettings((current) => current ? { ...current, pendingCount: result.pendingCount } : current);
      setMessage(
        result.skipped
          ? t('Email delivery is not configured yet.')
          : t(`Processed ${result.sent} email(s); ${result.failed} failed.`),
      );
    } catch (error) {
      setMessage(apiErrorMessage(error));
    } finally {
      setBusy(false);
    }
  }

  return (
    <section className="admin-card">
      <div className="admin-card-head">
        <div>
          <div className="admin-card-eyebrow">{t('03 · Email delivery')}</div>
          <h2>{t('Gmail notifications')}</h2>
          <p>
            {t('Configure the sender used for team invitations and booking, payment, and account emails.')}
          </p>
        </div>
        <span className={`admin-badge ${settings?.deliveryReady ? 'is-teal' : ''}`}>
          {loading
            ? t('Loading')
            : settings?.deliveryReady
              ? t('Ready')
              : t('Not configured')}
        </span>
      </div>

      {loading ? (
        <p role="status">{t('Loading email settings…')}</p>
      ) : (
        <>
          {mockFrontend && (
            <p className="admin-toast">
              {t('Email credentials are saved and used by the secure backend. A server-backed admin session, MongoDB, and EMAIL_CREDENTIAL_ENCRYPTION_KEY are required; demo-only login cannot send real email.')}
            </p>
          )}
          {settings && !settings.encryptionKeyConfigured && (
            <p className="admin-toast" role="status">
              {t('The server must be configured with EMAIL_CREDENTIAL_ENCRYPTION_KEY before saving an app password.')}
            </p>
          )}
          {message && <p className="admin-toast" role="status">{message}</p>}

          <form onSubmit={saveSettings} style={{ display: 'grid', gap: 12 }}>
            <div className="admin-form-grid">
              <label className="admin-field">
                <span>{t('Gmail sender address')}</span>
                <input
                  type="email"
                  autoComplete="email"
                  required
                  value={senderEmail}
                  placeholder="e.g. notifications@tourostad.com"
                  onChange={(event) => setSenderEmail(event.target.value)}
                />
              </label>
              <PasswordInput
                label={t('Gmail app password')}
                labelClassName="admin-field"
                required={!settings?.configured}
                autoComplete="new-password"
                value={appPassword}
                placeholder={settings?.configured
                  ? t('Leave blank to keep the current password')
                  : t('Enter your Gmail app password')}
                onChange={(event) => setAppPassword(event.target.value)}
              />
            </div>
            <PasswordInput
              label={t('Current admin password')}
              labelClassName="admin-field"
              autoComplete="current-password"
              required
              value={currentAdminPassword}
              onChange={(event) => setCurrentAdminPassword(event.target.value)}
            />
            <p>{t('The app password is never returned to the browser. Use a Gmail app password, not your account password.')}</p>
            <button
              type="submit"
              className="primary-button"
              disabled={busy || !settings?.encryptionKeyConfigured}
            >
              {busy ? t('Saving…') : t('Save email settings')}
            </button>
          </form>

          <div className="admin-form-grid" style={{ marginTop: 16 }}>
            <label className="admin-field">
              <span>{t('Test recipient')}</span>
              <input
                type="email"
                autoComplete="email"
                value={testRecipient}
                placeholder="e.g. you@example.com"
                onChange={(event) => setTestRecipient(event.target.value)}
              />
            </label>
            <div style={{ display: 'flex', alignItems: 'end', gap: 10, flexWrap: 'wrap' }}>
              <button
                type="button"
                className="soft-button"
                disabled={busy || !settings?.deliveryReady || !testRecipient}
                onClick={sendTest}
              >
                {t('Send test email')}
              </button>
              <button
                type="button"
                className="soft-button"
                disabled={busy || !settings?.deliveryReady || settings.pendingCount === 0}
                onClick={deliverPending}
              >
                {t(`Deliver queued emails (${settings?.pendingCount ?? 0})`)}
              </button>
            </div>
          </div>
        </>
      )}
    </section>
  );
}

type WorkspaceKeyStatus = {
  configured: boolean;
  source: 'database' | 'environment' | 'none';
};

type WorkspaceKeySettingsState = {
  admin: WorkspaceKeyStatus;
  staff: WorkspaceKeyStatus;
};

function WorkspaceKeysSettings() {
  const { t } = useLanguage();
  const mockFrontend = USE_MOCK_API;
  const [settings, setSettings] = useState<WorkspaceKeySettingsState | null>(null);
  const [adminKey, setAdminKey] = useState('');
  const [staffKey, setStaffKey] = useState('');
  const [currentAdminPassword, setCurrentAdminPassword] = useState('');
  const [busy, setBusy] = useState(false);
  const [loading, setLoading] = useState(true);
  const [message, setMessage] = useState('');

  useEffect(() => {
    let active = true;
    apiFetch<WorkspaceKeySettingsState>('/admin/settings/workspace-keys', { forceLive: true })
      .then((result) => {
        if (active) setSettings(result);
      })
      .catch((error: unknown) => {
        if (active) setMessage(apiErrorMessage(error));
      })
      .finally(() => {
        if (active) setLoading(false);
      });
    return () => {
      active = false;
    };
  }, []);

  function statusLabel(status: WorkspaceKeyStatus | undefined) {
    if (!status) return t('Unavailable');
    if (status.source === 'database') return t('Configured in database');
    if (status.source === 'environment') return t('Using legacy environment key');
    return t('Not configured');
  }

  async function saveKeys(event: FormEvent) {
    event.preventDefault();
    const adminValue = adminKey.trim();
    const staffValue = staffKey.trim();
    const input = {
      ...(adminValue ? { adminKey: adminValue } : {}),
      ...(staffValue ? { staffKey: staffValue } : {}),
    };
    if (!settings || (!adminValue && !staffValue)) return;
    if (!currentAdminPassword) {
      setMessage(t('Enter your current admin password before saving settings.'));
      return;
    }

    setBusy(true);
    setMessage('');
    try {
      const result = await apiFetch<WorkspaceKeySettingsState>(
        '/admin/settings/workspace-keys',
        {
          method: 'PUT',
          body: JSON.stringify({ ...input, currentPassword: currentAdminPassword }),
          forceLive: true,
        },
      );
      setSettings(result);
      setAdminKey('');
      setStaffKey('');
      setCurrentAdminPassword('');
      setMessage(t('Workspace keys saved. The raw keys cannot be viewed again.'));
    } catch (error) {
      setMessage(apiErrorMessage(error));
    } finally {
      setBusy(false);
    }
  }

  return (
    <section className="admin-card">
      <div className="admin-card-head">
        <div>
          <div className="admin-card-eyebrow">{t('04 · Workspace access keys')}</div>
          <h2>{t('Admin and staff workspace keys')}</h2>
          <p>
            {t('Create or rotate the access keys used by legacy workspace API routes.')}
          </p>
        </div>
      </div>

      {loading ? (
        <p role="status">{t('Loading workspace key settings…')}</p>
      ) : (
        <>
          {mockFrontend && (
            <p className="admin-toast">
              {t('A server-backed Admin session and MongoDB are required to manage workspace keys.')}
            </p>
          )}
          <p>
            {t('Keys are write-only and stored as salted Scrypt hashes. Save a secure copy before submitting; the raw key cannot be retrieved. A database key overrides its matching environment key.')}
          </p>
          {message && <p className="admin-toast" role="status">{message}</p>}

          <form onSubmit={saveKeys} style={{ display: 'grid', gap: 12 }}>
            <div className="admin-form-grid">
              <PasswordInput
                label={`${t('Admin workspace key')} · ${statusLabel(settings?.admin)}`}
                translateText={t}
                labelClassName="admin-field"
                autoComplete="new-password"
                minLength={24}
                maxLength={256}
                value={adminKey}
                placeholder={t('Enter a new key to add or rotate')}
                onChange={(event) => setAdminKey(event.target.value)}
                disabled={!settings || busy}
              />
              <PasswordInput
                label={`${t('Staff workspace key')} · ${statusLabel(settings?.staff)}`}
                translateText={t}
                labelClassName="admin-field"
                autoComplete="new-password"
                minLength={24}
                maxLength={256}
                value={staffKey}
                placeholder={t('Enter a new key to add or rotate')}
                onChange={(event) => setStaffKey(event.target.value)}
                disabled={!settings || busy}
              />
            </div>
            <PasswordInput
              label={t('Current admin password')}
              labelClassName="admin-field"
              autoComplete="current-password"
              required
              value={currentAdminPassword}
              onChange={(event) => setCurrentAdminPassword(event.target.value)}
              disabled={!settings || busy}
            />
            <button
              type="submit"
              className="primary-button"
              disabled={busy || !settings || (!adminKey.trim() && !staffKey.trim())}
            >
              {busy ? t('Saving…') : t('Save workspace keys')}
            </button>
          </form>
        </>
      )}
    </section>
  );
}
