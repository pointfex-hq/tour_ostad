'use client';

import { FormEvent, useEffect, useState } from 'react';
import { AdminShell } from '@/components/admin-shell';
import { StyledDropdown } from '@/components/styled-dropdown';
import { useLanguage } from '@/components/language-provider';
import {
  DEFAULT_SETTINGS,
  readStore,
  STORE_KEYS,
  writeStore,
  type AdminSettingsData,
} from '@/lib/admin-store';

export default function AdminSettingsPage() {
  const { t } = useLanguage();
  const [settings, setSettings] = useState<AdminSettingsData>(DEFAULT_SETTINGS);
  const [toast, setToast] = useState('');

  useEffect(() => {
    setSettings(readStore(STORE_KEYS.settings, DEFAULT_SETTINGS));
  }, []);

  function updateField<K extends keyof AdminSettingsData>(
    key: K,
    value: AdminSettingsData[K],
  ) {
    setSettings((prev) => ({ ...prev, [key]: value }));
    setToast('');
  }

  function handleSave(event: FormEvent) {
    event.preventDefault();
    writeStore(STORE_KEYS.settings, settings);
    setToast('SSLCommerz payment settings and company defaults saved.');
  }

  function handleReset() {
    setSettings(DEFAULT_SETTINGS);
    writeStore(STORE_KEYS.settings, DEFAULT_SETTINGS);
    setToast('Restored default SSLCommerz and booking settings.');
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
            {t('✓ SSLCommerz Only')} · {t(settings.sslCommerzMode)}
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
                checked={settings.sslCommerzEnabled}
                onChange={(e) =>
                  updateField('sslCommerzEnabled', e.target.checked)
                }
              />
            </label>

            <div className="admin-form-grid">
              <div className="admin-field admin-dropdown-field">
                <span>{t('SSLCommerz environment')}</span>
                <StyledDropdown
                  label="Environment"
                  value={settings.sslCommerzMode}
                  options={['Live', 'Sandbox']}
                  onChange={(val) =>
                    updateField(
                      'sslCommerzMode',
                      val as AdminSettingsData['sslCommerzMode'],
                    )
                  }
                />
              </div>

              <label className="admin-field">
                <span>{t('SSLCommerz Store ID')}</span>
                <input
                  value={settings.sslStoreId}
                  placeholder="e.g. tourostadlive01"
                  onChange={(e) => updateField('sslStoreId', e.target.value)}
                />
              </label>
            </div>

            <label className="admin-switch-row">
              <div>
                <strong>
                  {t('Auto-confirm booking on verified SSLCommerz IPN')}
                </strong>
                <small>SSLCommerz IPN</small>
              </div>
              <input
                type="checkbox"
                className="admin-switch"
                checked={settings.sslAutoConfirmIpn}
                onChange={(e) =>
                  updateField('sslAutoConfirmIpn', e.target.checked)
                }
              />
            </label>

            <label className="admin-switch-row">
              <div>
                <strong>
                  {t('Email digital booking receipt after SSLCommerz payment')}
                </strong>
                <small>PDF / Email</small>
              </div>
              <input
                type="checkbox"
                className="admin-switch"
                checked={settings.sslSendReceiptEmail}
                onChange={(e) =>
                  updateField('sslSendReceiptEmail', e.target.checked)
                }
              />
            </label>

            <label className="admin-switch-row">
              <div>
                <strong>{t('Enable SSLCommerz card EMI option')}</strong>
                <small>SSLCommerz EMI</small>
              </div>
              <input
                type="checkbox"
                className="admin-switch"
                checked={settings.sslAllowEmi}
                onChange={(e) => updateField('sslAllowEmi', e.target.checked)}
              />
            </label>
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
              {t('Save settings')}
            </button>
            <button
              type="button"
              className="soft-button"
              onClick={handleReset}
            >
              {t('Reset defaults')}
            </button>
          </div>
        </section>
      </form>
    </AdminShell>
  );
}
