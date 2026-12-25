'use client';

import { ChangeEvent, FormEvent, useEffect, useState } from 'react';
import { AdminShell } from '@/components/admin-shell';
import {
  COMPANY_BRANDING_UPDATED_EVENT,
  useCompanyBrandLogo,
  useCompanyBrandName,
} from '@/components/company-branding-provider';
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

function emailChangeErrorMessage(error: unknown, fallback: string): string {
  const details = (error as ApiError | null)?.error;
  const message = details?.message ?? fallback;
  return details?.correlationId
    ? `${message} (Reference: ${details.correlationId})`
    : message;
}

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
  const brandLogoUrl = useCompanyBrandLogo();
  const brandName = useCompanyBrandName();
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
  const [profileConfirmationPassword, setProfileConfirmationPassword] = useState('');
  const [securityCurrentPassword, setSecurityCurrentPassword] = useState('');
  const [newPassword, setNewPassword] = useState('');
  const [confirmPassword, setConfirmPassword] = useState('');
  const [showPasswords, setShowPasswords] = useState(false);
  const [profileToast, setProfileToast] = useState('');
  const [profileToastIsError, setProfileToastIsError] = useState(false);
  const [profileBusy, setProfileBusy] = useState(false);
  const [logoToast, setLogoToast] = useState('');
  const [logoToastIsError, setLogoToastIsError] = useState(false);
  const [logoBusy, setLogoBusy] = useState(false);
  const [brandNameDraft, setBrandNameDraft] = useState(brandName);
  const [emailDraft, setEmailDraft] = useState('');
  const [pendingEmail, setPendingEmail] = useState('');
  const [emailOtp, setEmailOtp] = useState('');
  const [emailChangeBusy, setEmailChangeBusy] = useState(false);
  const [securityToast, setSecurityToast] = useState('');
  const [securityError, setSecurityError] = useState('');
  const [securityBusy, setSecurityBusy] = useState(false);

  useEffect(() => {
    let active = true;
    void apiFetch<AccountProfile>('/me', { forceLive: true })
      .then((account) => {
        if (active) {
          const nextProfile = mapProfile(account);
          setProfile(nextProfile);
          setEmailDraft(nextProfile.email);
        }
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

  useEffect(() => {
    setBrandNameDraft(brandName);
  }, [brandName]);

  function updateField<K extends keyof AdminProfileData>(
    key: K,
    value: AdminProfileData[K],
  ) {
    setProfile((prev) => ({ ...prev, [key]: value }));
    setProfileToast('');
    setProfileToastIsError(false);
  }

  async function saveAvatar(avatarUrl: string) {
    if (!profileConfirmationPassword) {
      setProfileToastIsError(true);
      setProfileToast('Enter your current admin password in Account Confirmation before changing your photo.');
      return;
    }
    setProfileBusy(true);
    setProfileToast('');
    try {
      await apiFetch<AccountProfile>('/me', {
        method: 'PATCH',
        body: JSON.stringify({ avatarUrl, currentPassword: profileConfirmationPassword }),
        forceLive: true,
      });
      setProfile((current) => ({ ...current, avatarUrl }));
      setProfileConfirmationPassword('');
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
    if (!profileConfirmationPassword) {
      setProfileToastIsError(true);
      setProfileToast('Enter your current admin password in Account Confirmation before changing your photo.');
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
    if (emailDraft.trim().toLowerCase() !== profile.email.toLowerCase()) {
      setProfileToastIsError(true);
      setProfileToast('Verify the new login email before saving profile details.');
      return;
    }
    if (!profileConfirmationPassword) {
      setProfileToastIsError(true);
      setProfileToast('Enter your current admin password in Account Confirmation before saving profile details.');
      return;
    }
    setProfileBusy(true);
    setProfileToast('');
    try {
      const account = await apiFetch<AccountProfile>('/me', {
        method: 'PATCH',
        body: JSON.stringify({
          currentPassword: profileConfirmationPassword,
          name: profile.fullName,
          mobile: profile.phone.replace(/[\s()-]/g, ''),
          profession: profile.profession,
          officeLocation: profile.officeLocation,
          bio: profile.bio,
        }),
        forceLive: true,
      });
      setProfile(mapProfile(account));
      setProfileConfirmationPassword('');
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

  async function handleRequestEmailChange() {
    const nextEmail = emailDraft.trim().toLowerCase();
    if (!profileConfirmationPassword) {
      setProfileToastIsError(true);
      setProfileToast('Enter your current admin password in Account Confirmation before changing your login email.');
      return;
    }
    if (nextEmail === profile.email.toLowerCase()) {
      setProfileToastIsError(true);
      setProfileToast('Enter a different email address.');
      return;
    }

    setEmailChangeBusy(true);
    setProfileToast('');
    try {
      await apiFetch<{ verificationRequired: true }>('/me/change-email', {
        method: 'POST',
        body: JSON.stringify({ currentPassword: profileConfirmationPassword, email: nextEmail }),
        forceLive: true,
      });
      setPendingEmail(nextEmail);
      setEmailOtp('');
      setProfileToastIsError(false);
      setProfileToast('A 6-digit verification code was sent to the new email. Your current login stays active until you verify it.');
    } catch (error) {
      setProfileToastIsError(true);
      setProfileToast(emailChangeErrorMessage(error, 'Could not request an email change.'));
    } finally {
      setEmailChangeBusy(false);
    }
  }

  async function handleVerifyEmailChange() {
    const nextEmail = emailDraft.trim().toLowerCase();
    if (!pendingEmail || pendingEmail !== nextEmail) {
      setProfileToastIsError(true);
      setProfileToast('Request a verification code for this email address first.');
      return;
    }
    if (!profileConfirmationPassword) {
      setProfileToastIsError(true);
      setProfileToast('Enter your current admin password in Account Confirmation before verifying the new email.');
      return;
    }
    if (!/^\d{6}$/.test(emailOtp)) {
      setProfileToastIsError(true);
      setProfileToast('Enter the 6-digit verification code sent to your new email.');
      return;
    }

    setEmailChangeBusy(true);
    setProfileToast('');
    try {
      const verified = await apiFetch<{ verified: true; email: string }>('/me/change-email/verify', {
        method: 'POST',
        body: JSON.stringify({
          email: nextEmail,
          code: emailOtp,
          currentPassword: profileConfirmationPassword,
        }),
        forceLive: true,
      });
      setProfile((current) => ({ ...current, email: verified.email }));
      setEmailDraft(verified.email);
      setPendingEmail('');
      setEmailOtp('');
      setProfileConfirmationPassword('');
      setProfileToastIsError(false);
      setProfileToast('Login email verified and updated. Sign in with the new email next time.');
    } catch (error) {
      setProfileToastIsError(true);
      setProfileToast(emailChangeErrorMessage(error, 'Could not verify the new login email.'));
    } finally {
      setEmailChangeBusy(false);
    }
  }

  async function saveBrandLogo(brandLogoUrl: string) {
    if (!profileConfirmationPassword) {
      setLogoToastIsError(true);
      setLogoToast('Enter your current admin password in Account Confirmation before changing the website logo.');
      return;
    }

    setLogoBusy(true);
    setLogoToast('');
    try {
      await apiFetch<{ brandLogoUrl: string }>('/admin/settings/branding', {
        method: 'PUT',
        body: JSON.stringify({ currentPassword: profileConfirmationPassword, brandLogoUrl }),
        forceLive: true,
        refreshSessionOnUnauthorized: true,
      });
      setProfileConfirmationPassword('');
      setLogoToastIsError(false);
      setLogoToast(brandLogoUrl ? 'Website logo saved.' : 'Default website logo restored.');
      window.dispatchEvent(new CustomEvent(COMPANY_BRANDING_UPDATED_EVENT, {
        detail: { brandLogoUrl },
      }));
    } catch (error) {
      setLogoToastIsError(true);
      setLogoToast((error as ApiError)?.error?.message ?? 'Could not save the website logo.');
    } finally {
      setLogoBusy(false);
    }
  }

  async function saveBrandName() {
    const nextBrandName = brandNameDraft.trim();
    if (!nextBrandName) {
      setLogoToastIsError(true);
      setLogoToast('Brand name cannot be empty.');
      return;
    }
    if (!profileConfirmationPassword) {
      setLogoToastIsError(true);
      setLogoToast('Enter your current admin password in Account Confirmation before changing the brand name.');
      return;
    }

    setLogoBusy(true);
    setLogoToast('');
    try {
      const saved = await apiFetch<{ brandName: string }>('/admin/settings/branding', {
        method: 'PUT',
        body: JSON.stringify({
          currentPassword: profileConfirmationPassword,
          brandName: nextBrandName,
        }),
        forceLive: true,
        refreshSessionOnUnauthorized: true,
      });
      setProfileConfirmationPassword('');
      setBrandNameDraft(saved.brandName);
      setLogoToastIsError(false);
      setLogoToast('Brand name saved.');
      window.dispatchEvent(new CustomEvent(COMPANY_BRANDING_UPDATED_EVENT, {
        detail: { brandName: saved.brandName },
      }));
    } catch (error) {
      setLogoToastIsError(true);
      setLogoToast((error as ApiError)?.error?.message ?? 'Could not save the brand name.');
    } finally {
      setLogoBusy(false);
    }
  }

  async function handleBrandLogoUpload(event: ChangeEvent<HTMLInputElement>) {
    const file = event.target.files?.[0];
    if (!file) return;
    if (!profileConfirmationPassword) {
      setLogoToastIsError(true);
      setLogoToast('Enter your current admin password in Account Confirmation before changing the website logo.');
      event.target.value = '';
      return;
    }

    setLogoBusy(true);
    setLogoToast('');
    try {
      const formData = new FormData();
      formData.set('file', file, file.name);
      formData.set('alt', 'Tour Ostad logo');
      const uploaded = await apiFetch<{ url: string }>('/admin/media', {
        method: 'POST',
        body: formData,
        forceLive: true,
        refreshSessionOnUnauthorized: true,
      });
      const saved = await apiFetch<{ brandLogoUrl: string }>('/admin/settings/branding', {
        method: 'PUT',
        body: JSON.stringify({
          currentPassword: profileConfirmationPassword,
          brandLogoUrl: uploaded.url,
        }),
        forceLive: true,
        refreshSessionOnUnauthorized: true,
      });
      setProfileConfirmationPassword('');
      setLogoToastIsError(false);
      setLogoToast('Website logo saved.');
      window.dispatchEvent(new CustomEvent(COMPANY_BRANDING_UPDATED_EVENT, {
        detail: { brandLogoUrl: saved.brandLogoUrl },
      }));
    } catch (error) {
      setLogoToastIsError(true);
      setLogoToast((error as ApiError)?.error?.message ?? 'Could not upload the website logo.');
    } finally {
      setLogoBusy(false);
      event.target.value = '';
    }
  }

  async function handleUpdatePassword(event: FormEvent) {
    event.preventDefault();
    setSecurityError('');
    setSecurityToast('');

    if (securityCurrentPassword.length < 4) {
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
        body: JSON.stringify({ currentPassword: securityCurrentPassword, newPassword }),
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
      setSecurityCurrentPassword('');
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
      <section className="admin-card">
        <div className="admin-card-head">
          <div>
            <div className="admin-card-eyebrow">{t('Account confirmation')}</div>
            <h2>{t('Confirm account changes')}</h2>
            <p>{t('Enter your current password here before saving profile details, changing your photo or login email, or updating the brand name or logo.')}</p>
          </div>
        </div>
        <div className="admin-form-grid">
          <label className="admin-field is-full">
            <span>{t('Current password')}</span>
            <input
              type="password"
              autoComplete="current-password"
              value={profileConfirmationPassword}
              placeholder={t('Enter your current password')}
              onChange={(event) => setProfileConfirmationPassword(event.target.value)}
            />
          </label>
        </div>
      </section>

      <section className="admin-card">
        <div className="admin-card-head">
          <div>
            <div className="admin-card-eyebrow">{t('00 · Website branding')}</div>
            <h2>{t('Brand name and logo')}</h2>
            <p>{t('This name and logo appear together across the website and workspaces.')}</p>
          </div>
        </div>
        <div style={{ display: 'flex', alignItems: 'center', gap: 14, flexWrap: 'wrap' }}>
          <div
            style={{
              width: 52,
              height: 52,
              borderRadius: 14,
              background: '#f5fbf9',
              border: '1px solid #dceee8',
              display: 'grid',
              placeItems: 'center',
              overflow: 'hidden',
            }}
          >
            <img src={brandLogoUrl} alt="" style={{ width: '100%', height: '100%', objectFit: 'contain' }} />
          </div>
          <strong>{brandName}</strong>
          <label className="admin-row-btn" style={{ cursor: 'pointer', position: 'relative' }}>
            <input
              type="file"
              accept="image/avif,image/jpeg,image/png,image/webp"
              onChange={handleBrandLogoUpload}
              disabled={logoBusy}
              style={{ display: 'none' }}
            />
            {t(logoBusy ? 'Uploading…' : 'Change logo')}
          </label>
          {brandLogoUrl !== '/assets/Logo.png' && (
            <button
              type="button"
              className="admin-row-btn is-danger"
              onClick={() => void saveBrandLogo('')}
              disabled={logoBusy}
            >
              {t('Restore default logo')}
            </button>
          )}
        </div>
        <div className="admin-form-grid" style={{ marginTop: 16 }}>
          <label className="admin-field is-full">
            <span>{t('Brand name')}</span>
            <input
              required
              maxLength={80}
              value={brandNameDraft}
              placeholder="Tour Ostad"
              onChange={(event) => setBrandNameDraft(event.target.value)}
            />
            <small>{t('Displayed beside the logo across the website and workspaces.')}</small>
          </label>
        </div>
        <button
          type="button"
          className="primary-button"
          onClick={() => void saveBrandName()}
          disabled={logoBusy}
        >
          {t(logoBusy ? 'Saving…' : 'Save brand name')}
        </button>
        <small style={{ display: 'block', marginTop: 10, color: 'var(--muted)' }}>
          {t('Brand name and logo changes require your current admin password in Account Confirmation above.')}
        </small>
        {logoToast && (
          <p className={`admin-toast${logoToastIsError ? ' is-error' : ''}`} role={logoToastIsError ? 'alert' : 'status'}>
            {logoToastIsError ? '⚠ ' : '✓ '}{t(logoToast)}
          </p>
        )}
      </section>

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
              required
              autoComplete="email"
              value={emailDraft}
              onChange={(event) => {
                setEmailDraft(event.target.value);
                if (event.target.value.trim().toLowerCase() !== pendingEmail) {
                  setPendingEmail('');
                  setEmailOtp('');
                }
                setProfileToast('');
                setProfileToastIsError(false);
              }}
            />
            <small>{t('Current login email:')}{' '}{profile.email}</small>
            {pendingEmail === emailDraft.trim().toLowerCase() && pendingEmail && (
              <input
                type="text"
                inputMode="numeric"
                autoComplete="one-time-code"
                aria-label={t('6-digit verification code')}
                placeholder={t('Enter the 6-digit code')}
                maxLength={6}
                value={emailOtp}
                onChange={(event) => setEmailOtp(event.target.value.replace(/\D/g, '').slice(0, 6))}
              />
            )}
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
          <button
            type="submit"
            className="primary-button"
            disabled={profileBusy || emailDraft.trim().toLowerCase() !== profile.email.toLowerCase()}
          >
            {t(profileBusy ? 'Saving…' : 'Save profile details')}
          </button>
          <button
            type="button"
            className="admin-row-btn"
            onClick={() => void handleRequestEmailChange()}
            disabled={emailChangeBusy || emailDraft.trim().toLowerCase() === profile.email.toLowerCase()}
          >
            {t(emailChangeBusy ? 'Sending…' : pendingEmail === emailDraft.trim().toLowerCase() ? 'Resend verification code' : 'Send verification code')}
          </button>
          {pendingEmail === emailDraft.trim().toLowerCase() && pendingEmail && (
            <button
              type="button"
              className="primary-button"
              onClick={() => void handleVerifyEmailChange()}
              disabled={emailChangeBusy || emailOtp.length !== 6}
            >
              {t(emailChangeBusy ? 'Verifying…' : 'Verify code')}
            </button>
          )}
        </div>
        {emailDraft.trim().toLowerCase() !== profile.email.toLowerCase() && (
          <small style={{ display: 'block', marginTop: 8, color: 'var(--muted)' }}>
            {t('Verify the new login email before saving profile details.')}
          </small>
        )}
        <small style={{ display: 'block', marginTop: 8, color: 'var(--muted)' }}>
          {t('Profile details, photo, login email, brand name, and logo changes require your current password. Enter it in Account Confirmation above.')}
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
              value={securityCurrentPassword}
              placeholder={t('Enter your current password')}
              onChange={(e) => setSecurityCurrentPassword(e.target.value)}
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
