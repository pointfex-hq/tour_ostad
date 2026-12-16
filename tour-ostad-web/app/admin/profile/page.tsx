'use client';

import { ChangeEvent, FormEvent, useEffect, useState } from 'react';
import { AdminShell } from '@/components/admin-shell';
import { useLanguage } from '@/components/language-provider';
import { apiFetch, type ApiError } from '@/lib/api-client';
import {
  ACCOUNT_PROFILE_UPDATED_EVENT,
  compressImageFile,
  DEFAULT_ADMIN_PROFILE,
  getInitials,
  type AdminProfileData,
} from '@/lib/admin-store';

type AccountProfile = {
  name: string;
  email: string;
  mobile: string;
  profession?: string;
  officeLocation?: string;
  bio?: string;
  avatarUrl?: string;
  passwordChangedAt?: string | null;
};

function mapProfile(account: AccountProfile): AdminProfileData {
  return {
    ...DEFAULT_ADMIN_PROFILE,
    fullName: account.name,
    email: account.email,
    phone: account.mobile,
    profession: account.profession ?? '',
    officeLocation: account.officeLocation ?? '',
    bio: account.bio ?? '',
    avatarUrl: account.avatarUrl ?? '',
    twoFactorEnabled: false,
    passwordLastChanged: account.passwordChangedAt
      ? new Date(account.passwordChangedAt).toLocaleDateString('en-GB', {
          day: '2-digit',
          month: 'short',
          year: 'numeric',
        })
      : 'Not recorded',
  };
}

export default function AdminProfilePage() {
  const { t, localizeDigits } = useLanguage();
  const [profile, setProfile] = useState<AdminProfileData>(
    {
      ...DEFAULT_ADMIN_PROFILE,
      fullName: 'Admin',
      email: '',
      phone: '',
      profession: '',
      officeLocation: '',
      bio: '',
      avatarUrl: '',
      twoFactorEnabled: false,
      passwordLastChanged: 'Not recorded',
    },
  );
  const [currentPassword, setCurrentPassword] = useState('');
  const [newPassword, setNewPassword] = useState('');
  const [confirmPassword, setConfirmPassword] = useState('');
  const [showPasswords, setShowPasswords] = useState(false);
  const [profileToast, setProfileToast] = useState('');
  const [profileToastIsError, setProfileToastIsError] = useState(false);
  const [profileBusy, setProfileBusy] = useState(false);
  const [securityToast, setSecurityToast] = useState('');
  const [securityError, setSecurityError] = useState('');
  const [securityBusy, setSecurityBusy] = useState(false);

  useEffect(() => {
    let active = true;
    void apiFetch<AccountProfile>('/me', { forceLive: true })
      .then((account) => {
        if (active) setProfile(mapProfile(account));
      })
      .catch((error: ApiError) => {
        if (active) {
          setProfileToastIsError(true);
          setProfileToast(error?.error?.message ?? 'Could not load your account profile.');
        }
      });
    return () => {
      active = false;
    };
  }, []);

  function updateField<K extends keyof AdminProfileData>(
    key: K,
    value: AdminProfileData[K],
  ) {
    setProfile((prev) => ({ ...prev, [key]: value }));
    setProfileToast('');
    setProfileToastIsError(false);
  }

  async function saveAvatar(avatarUrl: string) {
    if (!currentPassword) {
      setProfileToastIsError(true);
      setProfileToast('Enter your current admin password in Security & Password before changing your photo.');
      return;
    }
    setProfileBusy(true);
    setProfileToast('');
    try {
      await apiFetch<AccountProfile>('/me', {
        method: 'PATCH',
        body: JSON.stringify({ avatarUrl, currentPassword }),
        forceLive: true,
      });
      setProfile((current) => ({ ...current, avatarUrl }));
      setCurrentPassword('');
      setProfileToastIsError(false);
      setProfileToast(avatarUrl ? 'Profile photo saved to your account.' : 'Profile photo removed.');
      window.dispatchEvent(new Event(ACCOUNT_PROFILE_UPDATED_EVENT));
    } catch (error) {
      setProfileToastIsError(true);
      setProfileToast((error as ApiError)?.error?.message ?? 'Could not save your profile photo.');
    } finally {
      setProfileBusy(false);
    }
  }

  async function handleAvatarUpload(event: ChangeEvent<HTMLInputElement>) {
    const file = event.target.files?.[0];
    if (!file) return;
    if (!currentPassword) {
      setProfileToastIsError(true);
      setProfileToast('Enter your current admin password in Security & Password before changing your photo.');
      event.target.value = '';
      return;
    }
    try {
      const avatarUrl = await compressImageFile(file, 480, 0.75);
      await saveAvatar(avatarUrl);
    } catch (error) {
      setProfileToastIsError(true);
      setProfileToast((error as ApiError)?.error?.message ?? 'Could not save your profile photo.');
    } finally {
      event.target.value = '';
    }
  }

  async function handleSaveProfile(event: FormEvent) {
    event.preventDefault();
    if (!currentPassword) {
      setProfileToastIsError(true);
      setProfileToast('Enter your current admin password in Security & Password before saving profile details.');
      return;
    }
    setProfileBusy(true);
    setProfileToast('');
    try {
      const account = await apiFetch<AccountProfile>('/me', {
        method: 'PATCH',
        body: JSON.stringify({
          currentPassword,
          name: profile.fullName,
          mobile: profile.phone.replace(/[\s()-]/g, ''),
          profession: profile.profession,
          officeLocation: profile.officeLocation,
          bio: profile.bio,
        }),
        forceLive: true,
      });
      setProfile(mapProfile(account));
      setCurrentPassword('');
      setProfileToastIsError(false);
      setProfileToast('Admin profile details saved to your account.');
      window.dispatchEvent(new Event(ACCOUNT_PROFILE_UPDATED_EVENT));
    } catch (error) {
      setProfileToastIsError(true);
      setProfileToast((error as ApiError)?.error?.message ?? 'Could not save your profile details.');
    } finally {
      setProfileBusy(false);
    }
  }

  async function handleUpdatePassword(event: FormEvent) {
    event.preventDefault();
    setSecurityError('');
    setSecurityToast('');

    if (currentPassword.length < 4) {
      setSecurityError('Please enter your current password.');
      return;
    }
    if (newPassword.length < 8) {
      setSecurityError('New password must be at least 8 characters long.');
      return;
    }
    if (newPassword !== confirmPassword) {
      setSecurityError('New password and confirmation do not match.');
      return;
    }

    setSecurityBusy(true);
    try {
      await apiFetch<{ changed: true }>('/me/change-password', {
        method: 'POST',
        body: JSON.stringify({ currentPassword, newPassword }),
        forceLive: true,
      });
      setProfile((current) => ({
        ...current,
        passwordLastChanged: new Date().toLocaleDateString('en-GB', {
          day: '2-digit',
          month: 'short',
          year: 'numeric',
        }),
      }));
      setCurrentPassword('');
      setNewPassword('');
      setConfirmPassword('');
      setSecurityToast('Password changed on your account. Sign in again to continue.');
    } catch (error) {
      setSecurityError((error as ApiError)?.error?.message ?? 'Could not update your password.');
    } finally {
      setSecurityBusy(false);
    }
  }

  const strengthScore =
    (newPassword.length >= 8 ? 1 : 0) +
    (/[A-Z]/.test(newPassword) ? 1 : 0) +
    (/[0-9]/.test(newPassword) ? 1 : 0) +
    (/[^A-Za-z0-9]/.test(newPassword) ? 1 : 0);
  const strengthLabel =
    !newPassword
      ? ''
      : strengthScore <= 1
        ? 'Weak'
        : strengthScore === 2
          ? 'Fair'
          : strengthScore === 3
            ? 'Good'
            : 'Strong';

  return (
    <AdminShell
      eyebrow="Administrator Account & Security"
      title={profile.fullName || 'Admin Profile'}
      subtitle={`${profile.profession} · ${profile.officeLocation} · Manage your personal details, profile photo, and account password.`}
      heroAction={
        <div className="admin-hero-stat">
          <strong>{t('Super Admin')}</strong>
          <span>{t('Full website & staff access')}</span>
        </div>
      }
    >
      {/* Card 01: Personal & Professional Details */}
      <form className="admin-card" onSubmit={handleSaveProfile}>
        <div className="admin-card-head">
          <div>
            <div className="admin-card-eyebrow">{t('01 · Admin identity')}</div>
            <h2>{t('Personal & professional details')}</h2>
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
              {profile.fullName}
            </strong>
            <small style={{ color: 'var(--muted)', display: 'block', marginBottom: 8 }}>
              {profile.profession} · {profile.email}
            </small>
            <div style={{ display: 'flex', gap: 8, flexWrap: 'wrap' }}>
              <label
                className="admin-row-btn"
                style={{ cursor: 'pointer', position: 'relative' }}
              >
                <input
                  type="file"
                  accept="image/*"
                  onChange={handleAvatarUpload}
                  disabled={profileBusy}
                  style={{ display: 'none' }}
                />
                ↑ {t('Upload photo')}
              </label>
              {profile.avatarUrl && (
                <button
                  type="button"
                  className="admin-row-btn is-danger"
                  onClick={() => void saveAvatar('')}
                  disabled={profileBusy}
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
              placeholder="e.g. Sifat Mazib"
              onChange={(e) => updateField('fullName', e.target.value)}
            />
          </label>

          <label className="admin-field">
            <span>{t('Profession / Role title')}</span>
            <input
              required
              value={profile.profession}
              placeholder="e.g. Founder & Operations Director"
              onChange={(e) => updateField('profession', e.target.value)}
            />
          </label>

          <label className="admin-field">
            <span>{t('Admin email')}</span>
            <input
              type="email"
              readOnly
              value={profile.email}
            />
            <small>{t('Login email changes require account verification.')}</small>
          </label>

          <label className="admin-field">
            <span>{t('Phone number')}</span>
            <input
              type="tel"
              required
              value={profile.phone}
              placeholder="+880 1712-908877"
              onChange={(e) => updateField('phone', e.target.value)}
            />
          </label>

          <label className="admin-field is-full">
            <span>{t('Office / Base location')}</span>
            <input
              value={profile.officeLocation}
              placeholder="e.g. Banani, Dhaka"
              onChange={(e) => updateField('officeLocation', e.target.value)}
            />
          </label>

          <label className="admin-field is-full">
            <span>{t('Executive bio / signature')}</span>
            <textarea
              rows={3}
              value={profile.bio}
              placeholder="Share a short professional bio or signature."
              onChange={(e) => updateField('bio', e.target.value)}
            />
          </label>
        </div>

        <div style={{ display: 'flex', gap: 10, flexWrap: 'wrap' }}>
          <button type="submit" className="primary-button" disabled={profileBusy}>
            {t(profileBusy ? 'Saving…' : 'Save profile details')}
          </button>
        </div>
        <small style={{ display: 'block', marginTop: 8, color: 'var(--muted)' }}>
          {t('Profile detail and photo changes require your current password. Enter it in Security & Password below.')}
        </small>

        {profileToast && (
          <p className={`admin-toast${profileToastIsError ? ' is-error' : ''}`} role={profileToastIsError ? 'alert' : 'status'}>
            {profileToastIsError ? '⚠ ' : '✓ '}{profileToast}
          </p>
        )}
      </form>

      {/* Card 02: Password & Security */}
      <form className="admin-card" onSubmit={handleUpdatePassword}>
        <div className="admin-card-head">
          <div>
            <div className="admin-card-eyebrow">
              {t('02 · Security & password')}
            </div>
            <h2>{t('Change admin password')}</h2>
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
            <small>{t('This password confirms profile changes and password updates.')}</small>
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
            <span style={{ fontSize: 12.5, fontWeight: 700, color: 'var(--muted)' }}>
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
          <button type="submit" className="primary-button" disabled={securityBusy}>
            {t(securityBusy ? 'Updating…' : 'Update password')}
          </button>
        </div>

        {securityError && (
          <p className="admin-toast is-error" role="alert">
            {t(securityError)}
          </p>
        )}
        {securityToast && (
          <p className="admin-toast" role="status">
            ✓ {t(securityToast)}
          </p>
        )}
      </form>
    </AdminShell>
  );
}
