'use client';

import { FormEvent, useEffect, useState } from 'react';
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
  writeStore,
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

export default function AdminSettingsPage() {
  const { t } = useLanguage();
  const [settings, setSettings] = useState<AdminSettingsData>(DEFAULT_SETTINGS);
  const [paymentSettings, setPaymentSettings] = useState<SslCommerzSettingsState>(DEFAULT_SSL_SETTINGS);
  const [paymentSettingsLoaded, setPaymentSettingsLoaded] = useState(false);
  const [paymentSettingsDirty, setPaymentSettingsDirty] = useState(false);
  const [storePassword, setStorePassword] = useState('');
  const [paymentError, setPaymentError] = useState('');
  const [saving, setSaving] = useState(false);
  const [toast, setToast] = useState('');

  useEffect(() => {
    const stored = readStore<Partial<AdminSettingsData>>(STORE_KEYS.settings, {});
    const safeCompanySettings: AdminSettingsData = {
      companyName: stored.companyName ?? DEFAULT_SETTINGS.companyName,
      supportEmail: stored.supportEmail ?? DEFAULT_SETTINGS.supportEmail,
      supportPhone: stored.supportPhone ?? DEFAULT_SETTINGS.supportPhone,
      holdDurationMinutes: stored.holdDurationMinutes ?? DEFAULT_SETTINGS.holdDurationMinutes,
      currency: stored.currency ?? DEFAULT_SETTINGS.currency,
      timezone: stored.timezone ?? DEFAULT_SETTINGS.timezone,
    };
    setSettings(safeCompanySettings);
    writeStore(STORE_KEYS.settings, safeCompanySettings);
    apiFetch<SslCommerzSettingsState>('/admin/settings/sslcommerz', { forceLive: true })
      .then((result) => {
        setPaymentSettings(result);
        setPaymentSettingsLoaded(true);
      })
      .catch((error: unknown) => {
        setPaymentError(apiErrorMessage(error));
        setPaymentSettingsLoaded(true);
      });
  }, []);

  function updateField<K extends keyof AdminSettingsData>(
    key: K,
    value: AdminSettingsData[K],
  ) {
    setSettings((prev) => ({ ...prev, [key]: value }));
    setToast('');
  }

  function updatePaymentSettings(update: Partial<SslCommerzSettingsState>) {
    setPaymentSettings((current) => ({ ...current, ...update }));
    setPaymentSettingsDirty(true);
    setToast('');
  }

  async function handleSave(event: FormEvent) {
    event.preventDefault();
    setSaving(true);
    if (paymentSettingsLoaded) setPaymentError('');
    setToast('');
    try {
      if (!writeStore(STORE_KEYS.settings, settings)) {
        throw new Error('Could not save company defaults in this browser.');
      }
      const shouldSavePayment = paymentSettingsLoaded
        && (paymentSettingsDirty || Boolean(storePassword));
      if (shouldSavePayment) {
        const saved = await apiFetch<SslCommerzSettingsState>('/admin/settings/sslcommerz', {
          method: 'PUT',
          forceLive: true,
          body: JSON.stringify({
            enabled: paymentSettings.enabled,
            mode: paymentSettings.mode,
            storeId: paymentSettings.storeId,
            ...(storePassword ? { storePassword } : {}),
          }),
        });
        setPaymentSettings(saved);
        setStorePassword('');
        setPaymentSettingsDirty(false);
      }
      setToast(shouldSavePayment
        ? 'SSLCommerz settings saved to the database. Company defaults are saved in this browser only.'
        : 'Company defaults are saved in this browser only; no database settings were changed.');
    } catch (error) {
      setPaymentError(apiErrorMessage(error));
    } finally {
      setSaving(false);
    }
  }

  function handleReset() {
    setSettings(DEFAULT_SETTINGS);
    writeStore(STORE_KEYS.settings, DEFAULT_SETTINGS);
    setToast('Restored browser-only company defaults. Payment credentials were not changed.');
  }

  return (
    <AdminShell
      eyebrow="Payment Gateway & Platform Defaults"
      title="Workspace settings"
      subtitle="Configure SSLCommerz as the exclusive checkout payment gateway along with booking seat-hold and company defaults."
      heroAction={
        <div className="admin-hero-stat">
          <strong>SSLCommerz</strong>
          <span>
            {paymentSettings.configured ? t(paymentSettings.mode) : t('Not configured')}
          </span>
        </div>
      }
    >
      {toast && (
        <p className="admin-toast" role="status">
          ✓ {toast}
        </p>
      )}

      <form onSubmit={handleSave} style={{ display: 'grid', gap: 20 }}>
        {/* Card 1: SSLCommerz Exclusive Payment Channel */}
        <section className="admin-card">
          <div className="admin-card-head">
            <div>
              <div className="admin-card-eyebrow">
                {t('01 · Payment gateway')}
              </div>
              <h2>{t('SSLCommerz checkout configuration')}</h2>
              <p>
                {t(
                  'Configure SSLCommerz as the exclusive checkout payment gateway along with booking seat-hold and company defaults.',
                )}
              </p>
            </div>
            <span className="admin-badge is-teal">
              {t('✓ SSLCommerz Only')}
            </span>
          </div>

          <div style={{ display: 'grid', gap: 12 }}>
            <label className="admin-switch-row">
              <div>
                <strong>{t('Enable SSLCommerz online checkout')}</strong>
                <small>SSLCommerz · BDT</small>
              </div>
              <input
                type="checkbox"
                className="admin-switch"
                checked={paymentSettings.enabled}
                onChange={(e) => updatePaymentSettings({ enabled: e.target.checked })}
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
                  onChange={(e) => updatePaymentSettings({ storeId: e.target.value })}
                />
              </label>
            </div>

            <PasswordInput
              label={t('SSLCommerz Store Password')}
              labelClassName="admin-field"
              value={storePassword}
              placeholder={paymentSettings.configured ? 'Leave blank to keep the saved password' : 'Enter your Store Password'}
              autoComplete="new-password"
              onChange={(e) => {
                setStorePassword(e.target.value);
                setPaymentSettingsDirty(true);
              }}
            />
            <p style={{ margin: 0 }}>
              {paymentSettings.configured
                ? t('Credentials are encrypted in the database. Leave the password blank to keep it unchanged. Keep settings unchanged while payment attempts are pending.')
                : t('Enter the Store ID and Store Password provided in your SSLCommerz merchant account.')}
            </p>
            {!paymentSettings.encryptionKeyConfigured && (
              <p className="form-error" role="alert">
                {t('Set PAYMENT_CREDENTIAL_ENCRYPTION_KEY on the server before saving payment credentials.')}
              </p>
            )}
            {paymentError && <p className="form-error" role="alert">{t(paymentError)}</p>}
            {paymentSettings.configured && (
              <p style={{ margin: 0 }} role="status">
                {t('Credentials are stored securely; checkout connectivity has not been verified yet.')}
              </p>
            )}
          </div>
        </section>

        {/* Card 2: Booking & Company Defaults */}
        <section className="admin-card">
          <div className="admin-card-head">
            <div>
              <div className="admin-card-eyebrow">
                {t('02 · Company & booking policy')}
              </div>
              <h2>{t('Operational defaults')}</h2>
              <p>{t('Company details are stored in this browser only. The server currently uses a fixed 15-minute seat hold; changing this field does not change checkout behavior.')}</p>
            </div>
          </div>

          <div className="admin-form-grid">
            <label className="admin-field">
              <span>{t('Company name')}</span>
              <input
                value={settings.companyName}
                onChange={(e) => updateField('companyName', e.target.value)}
              />
            </label>

            <label className="admin-field">
              <span>{t('Support email')}</span>
              <input
                type="email"
                value={settings.supportEmail}
                onChange={(e) => updateField('supportEmail', e.target.value)}
              />
            </label>

            <label className="admin-field">
              <span>{t('Operations hotline')}</span>
              <input
                value={settings.supportPhone}
                onChange={(e) => updateField('supportPhone', e.target.value)}
              />
            </label>

            <label className="admin-field">
              <span>{t('Seat hold duration (minutes)')}</span>
              <input
                type="number"
                min="5"
                max="60"
                value={settings.holdDurationMinutes}
                onChange={(e) =>
                  updateField('holdDurationMinutes', Number(e.target.value))
                }
              />
            </label>

            <label className="admin-field">
              <span>{t('Default currency')}</span>
              <input
                value={settings.currency}
                onChange={(e) => updateField('currency', e.target.value)}
              />
            </label>

            <label className="admin-field">
              <span>{t('Timezone')}</span>
              <input
                value={settings.timezone}
                onChange={(e) => updateField('timezone', e.target.value)}
              />
            </label>
          </div>

          <div style={{ display: 'flex', gap: 10, flexWrap: 'wrap' }}>
            <button type="submit" className="primary-button">
              {saving ? t('Saving settings...') : t('Save settings')}
            </button>
            <button
              type="button"
              className="soft-button"
              onClick={handleReset}
              disabled={saving}
            >
              {t('Reset defaults')}
            </button>
          </div>
        </section>
      </form>
      <EmailDeliverySettings />
      <WorkspaceKeysSettings />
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
    setBusy(true);
    setMessage('');
    try {
      const result = await apiFetch<EmailSettingsState>('/admin/settings/email', {
        method: 'PUT',
        body: JSON.stringify({ senderEmail, appPassword: appPassword || undefined }),
        forceLive: true,
      });
      setSettings(result);
      setSenderEmail(result.senderEmail);
      setAppPassword('');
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
                  onChange={(event) => setSenderEmail(event.target.value)}
                />
              </label>
              <PasswordInput
                label={t('Gmail app password')}
                labelClassName="admin-field"
                required={!settings?.configured}
                autoComplete="new-password"
                value={appPassword}
                placeholder={settings?.configured ? t('Leave blank to keep the current password') : ''}
                onChange={(event) => setAppPassword(event.target.value)}
              />
            </div>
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

    setBusy(true);
    setMessage('');
    try {
      const result = await apiFetch<WorkspaceKeySettingsState>(
        '/admin/settings/workspace-keys',
        { method: 'PUT', body: JSON.stringify(input), forceLive: true },
      );
      setSettings(result);
      setAdminKey('');
      setStaffKey('');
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
