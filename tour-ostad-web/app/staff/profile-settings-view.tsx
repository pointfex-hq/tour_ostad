'use client';

import './profile-settings-view.css';
import { FormEvent, useEffect, useState } from 'react';
import Link from 'next/link';
import { tours } from '@/lib/mock-data';
import { StyledDropdown } from '@/components/styled-dropdown';
import { useLanguage } from '@/components/language-provider';
import { apiFetch, type ApiError } from '@/lib/api-client';
import { USE_MOCK_API } from '@/lib/runtime-mode';
import type { AccountProfileRecord } from '@/lib/user-account';

type DutyStatus = 'On duty' | 'Standby' | 'On break' | 'Off duty';

type StaffSettings = {
  displayName: string;
  role: string;
  email: string;
  phone: string;
  whatsapp: string;
  emergencyContact: string;
  baseCity: string;
  languages: string[];
  dutyStatus: DutyStatus;
  defaultView: string;
  checkinMode: string;
  autoTimestamp: boolean;
  pinCareAlerts: boolean;
  offlineCache: boolean;
  maskGuestIds: boolean;
  incidentAlerts: boolean;
  checklistReminders: boolean;
  checkinAlerts: boolean;
  weatherAdvisories: boolean;
  soundAlerts: boolean;
  quietHours: string;
};

type AssignedDeparture = {
  tourTitle: string;
  startDate: string;
};

const SETTINGS_KEY = 'tour-ostad-staff-settings-v1';

const ROLE_OPTIONS = [
  'Lead Field Guide',
  'Co-Guide',
  'Trip Coordinator',
  'Transport Marshal',
];
const STAFF_ROLES = [
  'TourManager',
  'Guide',
  'Staff',
];
const CITY_OPTIONS = ['Dhaka', 'Chattogram', 'Sylhet', "Cox's Bazar"];
const LANGUAGE_TAGS = ['Bangla', 'English', 'Chakma', 'Sylheti', 'Chittagonian'];
const DUTY_OPTIONS: DutyStatus[] = ['On duty', 'Standby', 'On break', 'Off duty'];
const VIEW_OPTIONS = [
  'Dashboard',
  'Departure checklist',
  'Travellers',
  'Checkpoints',
];
const CHECKIN_OPTIONS = [
  'One-tap check-in',
  'Require booking ref check',
];
const QUIET_HOURS_OPTIONS = ['Off', '22:00 – 06:00', '23:00 – 05:30'];

const DEFAULT_SETTINGS: StaffSettings = {
  displayName: 'Rafi Ahmed',
  role: 'Lead Field Guide',
  email: 'rafi.guide@tourostad.com',
  phone: '+880 1711-223344',
  whatsapp: '+880 1711-223344',
  emergencyContact: 'Hasan Ahmed (Brother) · +880 1712-998877',
  baseCity: 'Dhaka',
  languages: ['Bangla', 'English', 'Chakma'],
  dutyStatus: 'On duty',
  defaultView: 'Dashboard',
  checkinMode: 'One-tap check-in',
  autoTimestamp: true,
  pinCareAlerts: true,
  offlineCache: true,
  maskGuestIds: true,
  incidentAlerts: true,
  checklistReminders: true,
  checkinAlerts: true,
  weatherAdvisories: true,
  soundAlerts: false,
  quietHours: '23:00 – 05:30',
};

function getInitials(name: string) {
  const parts = name.trim().split(/\s+/).filter(Boolean);
  if (parts.length === 0) return 'ST';
  if (parts.length === 1) return parts[0].slice(0, 2).toUpperCase();
  return (parts[0][0] + parts[parts.length - 1][0]).toUpperCase();
}

function parseEmergencyContact(value: string) {
  const [identity = '', phone = ''] = value.split('·').map((part) => part.trim());
  const match = identity.match(/^(.+?)\s*\((.+)\)$/);
  return {
    emergencyName: match?.[1]?.trim() ?? identity,
    emergencyRelation: match?.[2]?.trim() ?? '',
    emergencyPhone: phone,
  };
}

export function StaffProfileSettingsView() {
  const { language, setLanguage, t, localizeDigits } = useLanguage();
  const [settings, setSettings] = useState<StaffSettings>(DEFAULT_SETTINGS);
  const [savedNotice, setSavedNotice] = useState('');
  const [confirmClear, setConfirmClear] = useState(false);
  const [profileLoading, setProfileLoading] = useState(!USE_MOCK_API);
  const [profileSaving, setProfileSaving] = useState(false);
  const [profileError, setProfileError] = useState('');
  const [profileReady, setProfileReady] = useState(USE_MOCK_API);
  const [assignedDeparture, setAssignedDeparture] = useState<AssignedDeparture | null>(null);
  const [departureError, setDepartureError] = useState('');

  const tour = tours[0];
  const departure = tour.departures[0];
  const tourTitle = USE_MOCK_API ? tour.title : assignedDeparture?.tourTitle ?? 'No assigned tour';
  const departureDate = USE_MOCK_API ? departure.date : assignedDeparture?.startDate.slice(0, 10) ?? '—';

  useEffect(() => {
    const legacyName = localStorage.getItem('staff-name');
    const saved = localStorage.getItem(SETTINGS_KEY);
    if (saved) {
      try {
        const parsed = JSON.parse(saved) as Partial<StaffSettings>;
        setSettings((prev) => ({
          ...prev,
          ...parsed,
          displayName: parsed.displayName || legacyName || prev.displayName,
        }));
        return;
      } catch {
        localStorage.removeItem(SETTINGS_KEY);
      }
    }
    if (legacyName) {
      setSettings((prev) => ({ ...prev, displayName: legacyName }));
    }
  }, []);

  useEffect(() => {
    if (USE_MOCK_API) return;
    const controller = new AbortController();
    apiFetch<AccountProfileRecord & { role?: string }>('/me', {
      signal: controller.signal,
      refreshSessionOnUnauthorized: true,
    })
      .then((account) => {
        const emergencyContact = [
          account.emergencyName
            ? `${account.emergencyName}${account.emergencyRelation ? ` (${account.emergencyRelation})` : ''}`
            : '',
          account.emergencyPhone ?? '',
        ].filter(Boolean).join(' · ');
        setSettings((current) => ({
          ...current,
          displayName: account.name,
          role: account.role && STAFF_ROLES.includes(account.role) ? account.role : 'Staff',
          email: account.email,
          phone: account.mobile,
          whatsapp: account.mobile,
          baseCity: account.city ?? '',
          emergencyContact,
        }));
        setProfileReady(true);
        if (account.preferredLanguage) setLanguage(account.preferredLanguage);
      })
      .catch((cause: unknown) => {
        if (!controller.signal.aborted) {
          setProfileReady(false);
          setProfileError((cause as ApiError)?.error?.message ?? 'Could not load your staff profile.');
        }
      })
      .finally(() => {
        if (!controller.signal.aborted) setProfileLoading(false);
      });
    return () => controller.abort();
  }, [setLanguage]);

  useEffect(() => {
    if (USE_MOCK_API) return;
    const controller = new AbortController();
    apiFetch<AssignedDeparture[]>('/staff/my-departures', { signal: controller.signal })
      .then((rows) => setAssignedDeparture(rows[0] ?? null))
      .catch((cause: unknown) => {
        if (!controller.signal.aborted) {
          setDepartureError((cause as ApiError)?.error?.message ?? 'Could not load your assigned tour.');
        }
      });
    return () => controller.abort();
  }, []);

  function updateField<K extends keyof StaffSettings>(
    key: K,
    value: StaffSettings[K],
  ) {
    setSettings((prev) => {
      const next = { ...prev, [key]: value };
      localStorage.setItem(SETTINGS_KEY, JSON.stringify(next));
      if (key === 'displayName') {
        localStorage.setItem('staff-name', String(value));
      }
      return next;
    });
    setSavedNotice('');
  }

  function toggleLanguageTag(lang: string) {
    const exists = settings.languages.includes(lang);
    const next = exists
      ? settings.languages.filter((item) => item !== lang)
      : [...settings.languages, lang];
    if (next.length === 0) return;
    updateField('languages', next);
  }

  async function handleSave(event: FormEvent) {
    event.preventDefault();
    setProfileError('');
    setSavedNotice('');
    setProfileSaving(true);
    try {
      if (!USE_MOCK_API) {
        const [name, mobile] = [settings.displayName.trim(), settings.phone.replace(/[\s-]/g, '')];
        await apiFetch<AccountProfileRecord>('/me', {
          method: 'PATCH',
          body: JSON.stringify({
            name,
            mobile,
            city: settings.baseCity.trim(),
            preferredLanguage: language,
            ...parseEmergencyContact(settings.emergencyContact),
          }),
          refreshSessionOnUnauthorized: true,
        });
      }
      localStorage.setItem(SETTINGS_KEY, JSON.stringify(settings));
      localStorage.setItem('staff-name', settings.displayName.trim());
      setSavedNotice(
        USE_MOCK_API
          ? 'Staff settings saved on this device.'
          : 'Profile details synced to your account. Workspace preferences are saved on this device.',
      );
    } catch (cause) {
      setProfileError((cause as ApiError)?.error?.message ?? 'Could not save your profile.');
    } finally {
      setProfileSaving(false);
    }
  }

  function handleReset() {
    const next = USE_MOCK_API
      ? DEFAULT_SETTINGS
      : {
          ...DEFAULT_SETTINGS,
          displayName: settings.displayName,
          role: settings.role,
          email: settings.email,
          phone: settings.phone,
          whatsapp: settings.whatsapp,
          emergencyContact: settings.emergencyContact,
          baseCity: settings.baseCity,
        };
    setSettings(next);
    localStorage.setItem(SETTINGS_KEY, JSON.stringify(next));
    if (USE_MOCK_API) localStorage.setItem('staff-name', next.displayName);
    setSavedNotice(USE_MOCK_API ? 'Default staff settings restored.' : 'Workspace preferences reset. Your account profile was not changed.');
  }

  function handleClearDeviceCache() {
    localStorage.removeItem('checklist-items-' + departure.id);
    localStorage.removeItem('checklist-' + departure.id);
    localStorage.removeItem('staff-manifest-checked-' + departure.id);
    localStorage.removeItem('tour-ostad-checkpoints');
    localStorage.removeItem('staff-notifications-state-v1');
    setConfirmClear(false);
    setSavedNotice('Local field cache cleared. Saved server check-ins, tasks, checkpoints, and notifications were not changed.');
  }

  const dutyTone =
    settings.dutyStatus === 'On duty'
      ? 'active'
      : settings.dutyStatus === 'Standby'
        ? 'standby'
        : 'idle';

  return (
    <section className="page-shell staff-page staff-settings-page">
      <Link className="staff-back-link" href="/staff">
        <span className="staff-back-arrow" aria-hidden="true">
          ←
        </span>
        <span>{t('Back to dashboard')}</span>
      </Link>

      {/* Emerald Staff Profile Hero */}
      <div className="staff-top staff-settings-hero">
        <div className="staff-hero-identity">
          <div className="staff-hero-avatar" aria-hidden="true">
            {getInitials(settings.displayName)}
          </div>
          <div className="staff-top-copy">
            <span className={`staff-live-badge duty-${dutyTone}`}>
              <i aria-hidden="true" /> {t(settings.dutyStatus)} · {t(tourTitle)}
            </span>
            <h1>{settings.displayName || t('Staff workspace')}</h1>
            <p>
              {t(settings.role)} · {t('Base:')} {t(settings.baseCity)} ·{' '}
              <span className="settings-nowrap">
                {t('Departure')} {localizeDigits(departureDate)}
              </span>
            </p>
          </div>
        </div>

        <div className="staff-id-card">
          <span>{t('Staff ID')}</span>
          <strong>{USE_MOCK_API ? 'TO-STF-04' : settings.role}</strong>
          <small>{t(USE_MOCK_API ? 'Verified field guide' : 'Role managed by administrator')}</small>
        </div>
      </div>

      {departureError && <p role="alert">{departureError}</p>}
      {profileError && <p role="alert">{profileError}</p>}
      {profileLoading && <p role="status">Loading your saved staff profile…</p>}
      <form className="staff-settings-form" onSubmit={handleSave}>
        {/* Card 01: Personal Profile & Contact */}
        <section className="settings-section-card">
          <div className="settings-card-head">
            <span className="settings-step-badge">{localizeDigits('01')}</span>
            <div>
              <h2>{t('Personal profile & contact')}</h2>
              <p>
                {t(
                  'Your account contact details sync to the server when saved. Workspace preferences are stored on this device.',
                )}
              </p>
            </div>
          </div>

          <div className="settings-grid-2">
            <label className="settings-field">
              <span>{t('Display name')}</span>
              <input
                required
                value={settings.displayName}
                placeholder={t('e.g. Rafi Ahmed')}
                onChange={(e) => updateField('displayName', e.target.value)}
              />
            </label>

            <div className="settings-field settings-dropdown-wrap">
              <span>{t('Role / Title')}</span>
              {USE_MOCK_API ? (
                <StyledDropdown
                  label="Role / Title"
                  value={settings.role}
                  options={ROLE_OPTIONS}
                  onChange={(val) => updateField('role', val)}
                />
              ) : <input value={settings.role} readOnly />}
            </div>

            <label className="settings-field">
              <span>{t('Work email')}</span>
              <input
                type="email"
                value={settings.email}
                placeholder="e.g. rafi.guide@tourostad.com"
                readOnly={!USE_MOCK_API}
                onChange={(e) => updateField('email', e.target.value)}
              />
            </label>

            <label className="settings-field">
              <span>{t('Field mobile number')}</span>
              <input
                type="tel"
                required={!USE_MOCK_API}
                value={settings.phone}
                placeholder="e.g. +880 1711-223344"
                onChange={(e) => updateField('phone', e.target.value)}
              />
            </label>

            <label className="settings-field">
              <span>{t('WhatsApp / Dispatch number')}</span>
              <input
                type="tel"
                value={settings.whatsapp}
                placeholder="e.g. +880 1711-223344"
                onChange={(e) => updateField('whatsapp', e.target.value)}
              />
            </label>

            <div className="settings-field settings-dropdown-wrap">
              <span>{t('Home hub / Base city')}</span>
              {USE_MOCK_API ? (
                <StyledDropdown
                  label="Home hub / Base city"
                  value={settings.baseCity}
                  options={CITY_OPTIONS}
                  onChange={(val) => updateField('baseCity', val)}
                />
              ) : (
                <input value={settings.baseCity} onChange={(event) => updateField('baseCity', event.target.value)} />
              )}
            </div>

            <label className="settings-field is-full">
              <span>{t('Staff emergency contact')}</span>
              <input
                value={settings.emergencyContact}
                placeholder={t('e.g. Name (Relation) · +880...')}
                onChange={(e) =>
                  updateField('emergencyContact', e.target.value)
                }
              />
            </label>

            <div className="settings-field is-full">
              <span>{t('Languages spoken in the field')}</span>
              <div
                className="settings-chip-group"
                role="group"
                aria-label={t('Languages spoken in the field')}
              >
                {LANGUAGE_TAGS.map((lang) => {
                  const selected = settings.languages.includes(lang);
                  return (
                    <button
                      key={lang}
                      type="button"
                      className={`settings-lang-chip${selected ? ' is-selected' : ''}`}
                      aria-pressed={selected}
                      onClick={() => toggleLanguageTag(lang)}
                    >
                      {selected ? '✓ ' : '+ '}
                      {t(lang)}
                    </button>
                  );
                })}
              </div>
            </div>
          </div>
        </section>

        {/* Card 02: Availability & Field Operations */}
        <section className="settings-section-card">
          <div className="settings-card-head">
            <span className="settings-step-badge">{localizeDigits('02')}</span>
            <div>
              <h2>{t('Availability & field operations')}</h2>
              <p>
                {t(
                  'Configure your live duty status, default workspace screen, and field check-in workflow.',
                )}
              </p>
            </div>
          </div>

          <div className="settings-field" style={{ marginBottom: 18 }}>
            <span>{t('Current duty status')}</span>
            <div
              className="duty-status-picker"
              role="group"
              aria-label={t('Current duty status')}
            >
              {DUTY_OPTIONS.map((status) => (
                <button
                  key={status}
                  type="button"
                  className={`duty-option-btn${settings.dutyStatus === status ? ' is-active' : ''}`}
                  aria-pressed={settings.dutyStatus === status}
                  onClick={() => updateField('dutyStatus', status)}
                >
                  <i aria-hidden="true" />
                  {t(status)}
                </button>
              ))}
            </div>
          </div>

          <div className="settings-grid-2" style={{ marginBottom: 18 }}>
            <div className="settings-field settings-dropdown-wrap">
              <span>{t('Default landing screen')}</span>
              <StyledDropdown
                label="Default landing screen"
                value={settings.defaultView}
                options={VIEW_OPTIONS}
                onChange={(val) => updateField('defaultView', val)}
              />
            </div>

            <div className="settings-field settings-dropdown-wrap">
              <span>{t('Guest check-in mode')}</span>
              <StyledDropdown
                label="Guest check-in mode"
                value={settings.checkinMode}
                options={CHECKIN_OPTIONS}
                onChange={(val) => updateField('checkinMode', val)}
              />
            </div>
          </div>

          <div className="settings-toggle-list">
            <label className="settings-switch-row">
              <div>
                <strong>{t('Auto-record checkpoint timestamps')}</strong>
                <small>
                  {t(
                    'Automatically attach current device time when marking a checkpoint completed or reopened.',
                  )}
                </small>
              </div>
              <input
                type="checkbox"
                className="settings-switch"
                checked={settings.autoTimestamp}
                onChange={(e) => updateField('autoTimestamp', e.target.checked)}
              />
            </label>

            <label className="settings-switch-row">
              <div>
                <strong>{t('Highlight guest medical & dietary notes')}</strong>
                <small>
                  {t(
                    'Show amber Care Note indicators directly on traveller cards for quick visibility.',
                  )}
                </small>
              </div>
              <input
                type="checkbox"
                className="settings-switch"
                checked={settings.pinCareAlerts}
                onChange={(e) => updateField('pinCareAlerts', e.target.checked)}
              />
            </label>

            <label className="settings-switch-row">
              <div>
                <strong>{t('Offline field cache mode')}</strong>
                <small>
                  {t(
                    'Keep manifest, checklist, and itinerary stored locally for low-signal hill routes like Sajek.',
                  )}
                </small>
              </div>
              <input
                type="checkbox"
                className="settings-switch"
                checked={settings.offlineCache}
                onChange={(e) => updateField('offlineCache', e.target.checked)}
              />
            </label>

            <label className="settings-switch-row">
              <div>
                <strong>{t('Mask sensitive guest IDs in lists')}</strong>
                <small>
                  {t(
                    'Keep NID and passport numbers partially masked in roster views to protect guest privacy.',
                  )}
                </small>
              </div>
              <input
                type="checkbox"
                className="settings-switch"
                checked={settings.maskGuestIds}
                onChange={(e) => updateField('maskGuestIds', e.target.checked)}
              />
            </label>
          </div>
        </section>

        {/* Card 03: Notifications & Alerts */}
        <section className="settings-section-card">
          <div className="settings-card-head">
            <span className="settings-step-badge">{localizeDigits('03')}</span>
            <div>
              <h2>{t('Notifications & alerts')}</h2>
              <p>
                {t(
                  'Choose which operational updates ping you during an active departure.',
                )}
              </p>
            </div>
          </div>

          <div className="settings-toggle-list" style={{ marginBottom: 18 }}>
            <label className="settings-switch-row">
              <div>
                <strong>{t('Instant incident escalation alerts')}</strong>
                <small>
                  {t(
                    'Notify immediately when High or Critical incidents are logged or updated by the office.',
                  )}
                </small>
              </div>
              <input
                type="checkbox"
                className="settings-switch"
                checked={settings.incidentAlerts}
                onChange={(e) =>
                  updateField('incidentAlerts', e.target.checked)
                }
              />
            </label>

            <label className="settings-switch-row">
              <div>
                <strong>{t('Pre-departure checklist reminders')}</strong>
                <small>
                  {t(
                    'Send a reminder 2 hours before departure if readiness tasks are still pending.',
                  )}
                </small>
              </div>
              <input
                type="checkbox"
                className="settings-switch"
                checked={settings.checklistReminders}
                onChange={(e) =>
                  updateField('checklistReminders', e.target.checked)
                }
              />
            </label>

            <label className="settings-switch-row">
              <div>
                <strong>{t('Traveller check-in updates')}</strong>
                <small>
                  {t(
                    'Show a live alert when travellers arrive or group headcount changes.',
                  )}
                </small>
              </div>
              <input
                type="checkbox"
                className="settings-switch"
                checked={settings.checkinAlerts}
                onChange={(e) => updateField('checkinAlerts', e.target.checked)}
              />
            </label>

            <label className="settings-switch-row">
              <div>
                <strong>{t('Weather, ferry & convoy advisories')}</strong>
                <small>
                  {t(
                    'Receive real-time Baghaihat convoy slots, Saint Martin ferry clearances, and storm alerts.',
                  )}
                </small>
              </div>
              <input
                type="checkbox"
                className="settings-switch"
                checked={settings.weatherAdvisories}
                onChange={(e) =>
                  updateField('weatherAdvisories', e.target.checked)
                }
              />
            </label>

            <label className="settings-switch-row">
              <div>
                <strong>{t('Sound & vibration alerts')}</strong>
                <small>
                  {t(
                    'Play an audible chime for urgent dispatches while the workspace is open.',
                  )}
                </small>
              </div>
              <input
                type="checkbox"
                className="settings-switch"
                checked={settings.soundAlerts}
                onChange={(e) => updateField('soundAlerts', e.target.checked)}
              />
            </label>
          </div>

          <div className="settings-grid-2">
            <div className="settings-field settings-dropdown-wrap">
              <span>{t('Quiet hours')}</span>
              <StyledDropdown
                label="Quiet hours"
                value={settings.quietHours}
                options={QUIET_HOURS_OPTIONS}
                onChange={(val) => updateField('quietHours', val)}
              />
            </div>

            <div className="settings-field settings-dropdown-wrap">
              <span>{t('Interface language')}</span>
              <StyledDropdown
                label="Interface language"
                value={language === 'bn' ? 'বাংলা (Bangla)' : 'English'}
                options={['English', 'বাংলা (Bangla)']}
                onChange={(val) =>
                  setLanguage(val.startsWith('বাংলা') ? 'bn' : 'en')
                }
              />
            </div>
          </div>
        </section>

        {/* Card 04: Device & Workspace Actions */}
        <section className="settings-section-card settings-device-card">
          <div className="settings-card-head">
            <span className="settings-step-badge">{localizeDigits('04')}</span>
            <div>
              <h2>{t('Device storage & actions')}</h2>
              <p>
                {t(
                  'Preferences save automatically to this device. You can reset defaults or clear cached field data anytime.',
                )}
              </p>
            </div>
          </div>

          <div className="settings-action-bar">
            <div className="settings-action-primary">
              <button type="submit" className="primary-button" disabled={profileSaving || profileLoading || (!USE_MOCK_API && !profileReady)}>
                {profileSaving ? t('Saving…') : t('Save settings')}
              </button>
              <button
                type="button"
                className="soft-button"
                onClick={handleReset}
                disabled={profileSaving || profileLoading}
              >
                {t('Reset defaults')}
              </button>
            </div>

            {confirmClear ? (
              <div className="settings-clear-confirm" role="alert">
                <span>{t('Clear only local cached data? Server-saved operations will remain unchanged.')}</span>
                <button
                  type="button"
                  className="red-button settings-xs-btn"
                  onClick={handleClearDeviceCache}
                >
                  {t('Confirm clear')}
                </button>
                <button
                  type="button"
                  className="soft-button settings-xs-btn"
                  onClick={() => setConfirmClear(false)}
                >
                  {t('Cancel')}
                </button>
              </div>
            ) : (
              <button
                type="button"
                className="settings-danger-outline"
                onClick={() => setConfirmClear(true)}
              >
                {t('Clear cached field data')}
              </button>
            )}
          </div>

          {savedNotice && (
            <p className="settings-saved-banner" role="status">
              ✓ {t(savedNotice)}
            </p>
          )}
        </section>
      </form>
    </section>
  );
}
