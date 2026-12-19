'use client';

import { ChangeEvent, FormEvent, useEffect, useState } from 'react';
import { UserShell } from '@/components/user-shell';
import { StyledDropdown } from '@/components/styled-dropdown';
import { useLanguage } from '@/components/language-provider';
import { api } from '@/lib/api-client';
import { USE_MOCK_API } from '@/lib/runtime-mode';
import { mapAccountProfile, notifyUserProfileChanged } from '@/lib/user-account';
import {
  compressImageFile,
  DEFAULT_USER_PROFILE,
  getInitials,
  readStore,
  USER_STORE_KEYS,
  writeStore,
  type UserProfile,
} from '@/lib/user-store';

const SEAT_OPTIONS = ['Window seat', 'Front row', 'Aisle seat', 'No preference'];

export default function UserSettingsPage() {
  const { t, localizeDigits, language } = useLanguage();
  const [profile, setProfile] = useState<UserProfile>(
    USE_MOCK_API
      ? DEFAULT_USER_PROFILE
      : {
          ...DEFAULT_USER_PROFILE,
          fullName: '',
          email: '',
          mobile: '',
          memberSince: '',
          memberTier: 'Traveller',
        },
  );
  const [currentPassword, setCurrentPassword] = useState('');
  const [newPassword, setNewPassword] = useState('');
  const [confirmPassword, setConfirmPassword] = useState('');
  const [showPasswords, setShowPasswords] = useState(false);
  const [profileToast, setProfileToast] = useState('');
  const [profileError, setProfileError] = useState('');
  const [securityToast, setSecurityToast] = useState('');
  const [securityError, setSecurityError] = useState('');
  const [profileLoading, setProfileLoading] = useState(true);
  const [profileSaving, setProfileSaving] = useState(false);
  const [passwordSaving, setPasswordSaving] = useState(false);

  useEffect(() => {
    if (USE_MOCK_API) {
      setProfile(readStore(USER_STORE_KEYS.profile, DEFAULT_USER_PROFILE));
      setProfileLoading(false);
      return;
    }

    let active = true;
    setProfile((current) => ({
      ...current,
      fullName: '',
      email: '',
      mobile: '',
      avatarUrl: '',
      memberSince: '',
      memberTier: 'Traveller',
    }));
    api.accountProfile()
      .then((account) => {
        if (active) setProfile((current) => mapAccountProfile(account, current));
      })
      .catch((error: unknown) => {
        if (active) {
          setProfileError(
            apiErrorMessage(error, t('Could not load your account profile.')),
          );
        }
      })
      .finally(() => {
        if (active) setProfileLoading(false);
      });
    return () => {
      active = false;
    };
  }, [t]);

  function updateField<K extends keyof UserProfile>(
    key: K,
    value: UserProfile[K],
  ) {
    setProfile((prev) => ({ ...prev, [key]: value }));
    setProfileToast('');
  }

  async function handleAvatarUpload(event: ChangeEvent<HTMLInputElement>) {
    const file = event.target.files?.[0];
    if (!file) return;
    try {
      const dataUrl = await compressImageFile(file, 480, 0.85);
      setProfile((current) => ({ ...current, avatarUrl: dataUrl }));
      setProfileToast(t('Photo selected. Save your profile to sync it to your account.'));
      setProfileError('');
    } catch (error) {
      setProfileError(
        apiErrorMessage(error, t('Could not process this photo.')),
      );
    } finally {
      event.target.value = '';
    }
  }

  async function handleSaveProfile(event: FormEvent) {
    event.preventDefault();
    setProfileError('');
    setProfileToast('');
    setProfileSaving(true);
    try {
      if (USE_MOCK_API) {
        writeStore(USER_STORE_KEYS.profile, profile);
      } else {
        const account = await api.updateAccountProfile({
          name: profile.fullName,
          mobile: profile.mobile.replace(/[^\d+]/g, ''),
          preferredLanguage: language,
          city: profile.city,
          dateOfBirth: profile.dateOfBirth,
          bloodGroup: profile.bloodGroup,
          nidMasked: profile.nidMasked,
          emergencyName: profile.emergencyName,
          emergencyRelation: profile.emergencyRelation,
          emergencyPhone: profile.emergencyPhone,
          dietaryPreference: profile.dietaryPreference,
          seatPreference: profile.seatPreference,
          medicalNotes: profile.medicalNotes,
          emailReceipts: profile.emailReceipts,
          tripReminders: profile.tripReminders,
          promoUpdates: profile.promoUpdates,
          avatarUrl: profile.avatarUrl,
        });
        const updated = mapAccountProfile(account, profile);
        setProfile(updated);
        notifyUserProfileChanged();
      }
      setProfileToast(t('Your profile and travel preferences have been saved!'));
    } catch (error) {
      setProfileError(
        apiErrorMessage(error, t('Could not save your profile. Please try again.')),
      );
    } finally {
      setProfileSaving(false);
    }
  }

  async function handleUpdatePassword(event: FormEvent) {
    event.preventDefault();
    setSecurityError('');
    setSecurityToast('');

    if (!currentPassword) {
      setSecurityError(t('Please enter your current password.'));
      return;
    }
    if (newPassword.length < 8) {
      setSecurityError(t('New password must be at least 8 characters long.'));
      return;
    }
    if (newPassword !== confirmPassword) {
      setSecurityError(t('New password and confirmation do not match.'));
      return;
    }

    setPasswordSaving(true);
    try {
      if (USE_MOCK_API) {
        setSecurityError(t('Password changes are unavailable in demo mode.'));
        return;
      }
      await api.updateAccountPassword(currentPassword, newPassword);
      setCurrentPassword('');
      setNewPassword('');
      setConfirmPassword('');
      setSecurityToast(t('Password updated. Please sign in again.'));
      window.setTimeout(() => window.location.assign('/auth/login'), 1200);
    } catch (error) {
      setSecurityError(
        apiErrorMessage(error, t('Could not update your password. Please try again.')),
      );
    } finally {
      setPasswordSaving(false);
    }
  }

  const strengthScore =
    (newPassword.length >= 8 ? 1 : 0) +
    (/[A-Z]/.test(newPassword) ? 1 : 0) +
    (/[0-9]/.test(newPassword) ? 1 : 0) +
    (/[^A-Za-z0-9]/.test(newPassword) ? 1 : 0);
  const strengthLabel = !newPassword
    ? ''
    : strengthScore <= 1
      ? 'Weak'
      : strengthScore === 2
        ? 'Fair'
        : strengthScore === 3
          ? 'Good'
          : 'Strong';

  function apiErrorMessage(error: unknown, fallback: string): string {
    if (error instanceof Error) return error.message;
    if (
        typeof error === 'object' &&
        error !== null &&
        'error' in error &&
        typeof error.error === 'object' &&
        error.error !== null &&
        'message' in error.error &&
        typeof error.error.message === 'string'
    ) {
        return error.error.message;
    }
    return fallback;
  }

  return (
    <UserShell
      eyebrow={t('Personal Account & Security')}
      title={t('Settings & profile')}
      subtitle={t(
        'Manage your traveller profile, emergency contact, dietary & seat preferences, notifications, and account password.',
      )}
      heroAction={
        <div className="admin-hero-stat">
          <strong>{t(profile.memberTier)}</strong>
          <span>
            {t('Member since')} {profile.memberSince}
          </span>
        </div>
      }
    >
      {/* Card 01 & 02: Profile + Travel Preferences */}
      <form onSubmit={handleSaveProfile} style={{ display: 'grid', gap: 20 }}>
        <section className="admin-card">
          <div className="admin-card-head">
            <div>
              <div className="admin-card-eyebrow">
                {t('01 · Personal & contact details')}
              </div>
              <h2>{t('Profile & traveller info')}</h2>
              <p>
                {t(
                  'Used to pre-fill booking forms and keep your field guide informed.',
                )}
              </p>
            </div>
          </div>

          <div
            style={{
              display: 'flex',
              alignItems: 'center',
              gap: 18,
              flexWrap: 'wrap',
              padding: 16,
              borderRadius: 16,
              background: '#f5fbf9',
              border: '1px solid #dceee8',
            }}
          >
            <div
              style={{
                width: 72,
                height: 72,
                borderRadius: 20,
                background: 'linear-gradient(135deg, #064841, #08b89d)',
                color: '#fff',
                fontFamily: "'Fredoka', sans-serif",
                fontSize: 26,
                fontWeight: 700,
                display: 'grid',
                placeItems: 'center',
                overflow: 'hidden',
                flexShrink: 0,
              }}
            >
              {profile.avatarUrl ? (
                <img
                  src={profile.avatarUrl}
                  alt={profile.fullName}
                  style={{ width: '100%', height: '100%', objectFit: 'cover' }}
                />
              ) : (
                getInitials(profile.fullName)
              )}
            </div>
            <div style={{ flex: 1, minWidth: 200 }}>
              <strong style={{ display: 'block', fontSize: 16 }}>
                {profileLoading ? t('Loading profile…') : profile.fullName}
              </strong>
              <small
                style={{
                  color: 'var(--muted)',
                  display: 'block',
                  marginBottom: 8,
                }}
              >
                {profile.email} · {localizeDigits(profile.mobile)}
              </small>
              <div style={{ display: 'flex', gap: 8, flexWrap: 'wrap' }}>
                <label className="admin-row-btn" style={{ cursor: 'pointer' }}>
                  <input
                    type="file"
                    accept="image/*"
                    onChange={handleAvatarUpload}
                    style={{ display: 'none' }}
                  />
                  ↑ {t('Upload photo')}
                </label>
                {profile.avatarUrl && (
                  <button
                    type="button"
                    className="admin-row-btn is-danger"
                    onClick={() => {
                      const next = { ...profile, avatarUrl: '' };
                      setProfile(next);
                      setProfileToast(
                        t('Photo removed. Save your profile to sync this change.'),
                      );
                    }}
                  >
                    {t('Remove photo')}
                  </button>
                )}
              </div>
            </div>
          </div>

          <div className="admin-form-grid">
            <label className="admin-field">
              <span>{t('Full name')}</span>
              <input
                required
                value={profile.fullName}
                onChange={(e) => updateField('fullName', e.target.value)}
              />
            </label>

            <label className="admin-field">
              <span>{t('Email address')}</span>
              <input
                type="email"
                value={profile.email}
                readOnly
              />
              <small>{t('Email changes require a separate verification flow.')}</small>
            </label>

            <label className="admin-field">
              <span>{t('Mobile number')}</span>
              <input
                type="tel"
                required
                value={profile.mobile}
                onChange={(e) => updateField('mobile', e.target.value)}
              />
            </label>

            <label className="admin-field">
              <span>{t('City / Area')}</span>
              <input
                value={profile.city}
                onChange={(e) => updateField('city', e.target.value)}
              />
            </label>

            <label className="admin-field">
              <span>{t('Date of birth')}</span>
              <input
                type="date"
                value={profile.dateOfBirth}
                onChange={(e) => updateField('dateOfBirth', e.target.value)}
              />
            </label>

            <label className="admin-field">
              <span>{t('Blood group')}</span>
              <input
                value={profile.bloodGroup}
                onChange={(e) => updateField('bloodGroup', e.target.value)}
              />
            </label>

            <label className="admin-field">
              <span>{t('ID number (masked)')}</span>
              <input
                value={profile.nidMasked}
                onChange={(e) => updateField('nidMasked', e.target.value)}
              />
            </label>

            <label className="admin-field">
              <span>{t('Emergency contact name')}</span>
              <input
                value={profile.emergencyName}
                onChange={(e) => updateField('emergencyName', e.target.value)}
              />
            </label>

            <label className="admin-field">
              <span>{t('Relationship')}</span>
              <input
                value={profile.emergencyRelation}
                onChange={(e) =>
                  updateField('emergencyRelation', e.target.value)
                }
              />
            </label>

            <label className="admin-field">
              <span>{t('Emergency phone')}</span>
              <input
                type="tel"
                value={profile.emergencyPhone}
                onChange={(e) => updateField('emergencyPhone', e.target.value)}
              />
            </label>
          </div>
        </section>

        <section className="admin-card">
          <div className="admin-card-head">
            <div>
              <div className="admin-card-eyebrow">
                {t('02 · Travel preferences & alerts')}
              </div>
              <h2>{t('Comfort, care notes & notifications')}</h2>
            </div>
          </div>

          <div className="admin-form-grid">
            <div className="admin-field admin-dropdown-field">
              <span>{t('Seat preference')}</span>
              <StyledDropdown
                label="Seat preference"
                value={profile.seatPreference}
                options={SEAT_OPTIONS}
                onChange={(val) => updateField('seatPreference', val)}
              />
            </div>

            <label className="admin-field">
              <span>{t('Dietary preference')}</span>
              <input
                value={profile.dietaryPreference}
                onChange={(e) =>
                  updateField('dietaryPreference', e.target.value)
                }
              />
            </label>

            <label className="admin-field is-full">
              <span>{t('Medical notes')}</span>
              <input
                value={profile.medicalNotes}
                onChange={(e) => updateField('medicalNotes', e.target.value)}
              />
            </label>
          </div>

          <div style={{ display: 'grid', gap: 10 }}>
            <label className="admin-switch-row">
              <div>
                <strong>{t('Email SSLCommerz receipts & invoices')}</strong>
                <small>
                  {t(
                    'Receive instant digital payment receipts after every booking.',
                  )}
                </small>
              </div>
              <input
                type="checkbox"
                className="admin-switch"
                checked={profile.emailReceipts}
                onChange={(e) => updateField('emailReceipts', e.target.checked)}
              />
            </label>

            <label className="admin-switch-row">
              <div>
                <strong>{t('Pre-departure reminders & guide alerts')}</strong>
                <small>
                  {t(
                    'Get meet-up times, weather notes, and cottage details 24 hours before departure.',
                  )}
                </small>
              </div>
              <input
                type="checkbox"
                className="admin-switch"
                checked={profile.tripReminders}
                onChange={(e) => updateField('tripReminders', e.target.checked)}
              />
            </label>

            <label className="admin-switch-row">
              <div>
                <strong>{t('New departure & seasonal trip alerts')}</strong>
                <small>
                  {t(
                    'Hear first when fresh Sajek, Saint Martin, or Haor dates open.',
                  )}
                </small>
              </div>
              <input
                type="checkbox"
                className="admin-switch"
                checked={profile.promoUpdates}
                onChange={(e) => updateField('promoUpdates', e.target.checked)}
              />
            </label>
          </div>

          <div>
            <button
              type="submit"
              className="primary-button"
              disabled={profileLoading || profileSaving || Boolean(profileError)}
            >
              {profileSaving ? t('Saving…') : t('Save profile & preferences')}
            </button>
          </div>

          {profileError && (
            <p className="admin-toast is-error" role="alert">
              {profileError}
            </p>
          )}
          {profileToast && (
            <p className="admin-toast" role="status">
              ✓ {profileToast}
            </p>
          )}
        </section>
      </form>

      {/* Card 03: Password & Security */}
      <form className="admin-card" onSubmit={handleUpdatePassword}>
        <div className="admin-card-head">
          <div>
            <div className="admin-card-eyebrow">
              {t('03 · Password & account security')}
            </div>
            <h2>{t('Change password')}</h2>
            <p>
              {t('Last password update:')}{' '}
              <b>{localizeDigits(profile.passwordLastChanged)}</b>
            </p>
          </div>
          <button
            type="button"
            className="admin-row-btn"
            onClick={() => setShowPasswords((v) => !v)}
          >
            {showPasswords ? t('Hide passwords') : t('Show passwords')}
          </button>
        </div>

        <div className="admin-form-grid">
          <label className="admin-field is-full">
            <span>{t('Current password')}</span>
            <input
              type={showPasswords ? 'text' : 'password'}
              value={currentPassword}
              placeholder={t('Enter your current password')}
              onChange={(e) => setCurrentPassword(e.target.value)}
            />
          </label>

          <label className="admin-field">
            <span>{t('New password')}</span>
            <input
              type={showPasswords ? 'text' : 'password'}
              value={newPassword}
              placeholder={t('At least 8 characters (A-Z, 0-9, symbol)')}
              onChange={(e) => setNewPassword(e.target.value)}
            />
          </label>

          <label className="admin-field">
            <span>{t('Confirm new password')}</span>
            <input
              type={showPasswords ? 'text' : 'password'}
              value={confirmPassword}
              placeholder={t('Re-enter new password')}
              onChange={(e) => setConfirmPassword(e.target.value)}
            />
          </label>
        </div>

        {newPassword && (
          <div style={{ display: 'flex', alignItems: 'center', gap: 10 }}>
            <span
              style={{ fontSize: 12.5, fontWeight: 700, color: 'var(--muted)' }}
            >
              {t('Strength:')}
            </span>
            <span
              className={`admin-badge ${
                strengthScore >= 3
                  ? 'is-teal'
                  : strengthScore === 2
                    ? 'is-amber'
                    : 'is-cancelled'
              }`}
            >
              {t(strengthLabel)}
            </span>
          </div>
        )}

        <div>
          <button type="submit" className="primary-button" disabled={passwordSaving}>
            {passwordSaving ? t('Updating…') : t('Update password')}
          </button>
        </div>

        {securityError && (
          <p className="admin-toast is-error" role="alert">
            {securityError}
          </p>
        )}
        {securityToast && (
          <p className="admin-toast" role="status">
            ✓ {securityToast}
          </p>
        )}
      </form>
    </UserShell>
  );
}
