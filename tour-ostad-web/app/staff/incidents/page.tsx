'use client';

import './incidents.css';
import Link from 'next/link';
import { useState, type FormEvent } from 'react';
import { FieldWork } from '@/components/live-field-work';
import { StyledDropdown } from '@/components/styled-dropdown';
import { useLanguage } from '@/components/language-provider';
import { pushAdminNotification } from '@/lib/admin-store';
import { USE_MOCK_API } from '@/lib/runtime-mode';

type IncidentReport = {
  _id: string;
  title: string;
  status: string;
  updatedAt: string;
};

const SEVERITY_OPTIONS = ['Normal', 'High', 'Critical'];

export default function StaffIncidentsPage() {
  return !USE_MOCK_API ? (
    <FieldWork mode="incidents" />
  ) : (
    <WorkspaceKeyReports />
  );
}

function WorkspaceKeyReports() {
  const { t, localizeDigits } = useLanguage();
  const [severity, setSeverity] = useState('Normal');
  const [message, setMessage] = useState('');
  const [isError, setIsError] = useState(false);
  const [busy, setBusy] = useState(false);
  const [showKey, setShowKey] = useState(false);
  const [photoName, setPhotoName] = useState('');
  const [reports, setReports] = useState<IncidentReport[]>([]);
  async function send(form: HTMLFormElement, save: boolean) {
    setBusy(true);
    setIsError(false);
    const data = new FormData(form);
    const submittedTitle = String(data.get('title') || '').trim();
    const submittedDetails = String(data.get('details') || '').trim();
    const headers = { Authorization: 'Bearer ' + data.get('access') };
    data.delete('access');
    data.set('severity', severity);
    try {
      const response = await fetch('/api/v1/staff/incidents', {
        method: save ? 'POST' : 'GET',
        headers,
        body: save ? data : undefined,
      });
      const result = await response.json();
      if (!response.ok) {
        setIsError(true);
        setMessage(result.error?.message || 'Unable to process request.');
        return;
      }
      setReports(result.data || []);
      setMessage(save ? 'Report submitted.' : 'Reports refreshed.');
      if (save) {
        const staffName = localStorage.getItem('staff-name') || 'Staff guide';
        pushAdminNotification({
          category: 'Staff Activity',
          severity: severity === 'Normal' ? 'warning' : 'urgent',
          icon: '!',
          title: `${severity} incident logged by ${staffName}: ${submittedTitle || 'Field alert'}`,
          body: submittedDetails || 'New field incident submitted from the Staff Panel.',
          actor: `Staff · ${staffName}`,
          actionLabel: 'View notifications →',
          actionHref: '/admin/notifications',
        });
        for (const key of ['title', 'details', 'photo']) {
          const el = form.elements.namedItem(key) as HTMLInputElement | null;
          if (el) el.value = '';
        }
        setPhotoName('');
      }
    } catch {
      setIsError(true);
      setMessage('Could not reach the team. Please retry.');
    } finally {
      setBusy(false);
    }
  }

  const severityTone = severity.toLowerCase();

  return (
    <section className="staff-page incidents-page">
      <Link className="staff-back-link" href="/staff">
        <span className="staff-back-arrow" aria-hidden="true">
          ←
        </span>
        <span>{t('Back to dashboard')}</span>
      </Link>

      {/* Centered Emerald Field Operations Banner */}
      <div className="staff-top incidents-hero">
        <div className="staff-top-copy">
          <span className="staff-live-badge">
            <i aria-hidden="true" />{' '}
            {t('Field operations · Priority dispatch')}
          </span>
          <h1>{t('Incident reports')}</h1>
          <p>
            {t(
              'Log delays, guest health notes, transport issues, or safety alerts so the operations desk can respond right away.',
            )}
          </p>
        </div>
        <div className="incidents-severity-preview">
          <span>{t('Selected priority')}</span>
          <div className={`severity-pill is-${severityTone}`}>
            <i aria-hidden="true" />
            {t(severity)}
          </div>
        </div>
      </div>

      {/* Centered Incident Submission Form */}
      <form
        className="account-card incident-form"
        onSubmit={(e: FormEvent<HTMLFormElement>) => {
          e.preventDefault();
          send(e.currentTarget, true);
        }}
      >
        <div className="incidents-card-head">
          <div>
            <div className="staff-eyebrow">{t('New field alert')}</div>
            <h2>{t('Submit an incident report')}</h2>
            <p>
              {t(
                'All reports are timestamped and routed to the operations team.',
              )}
            </p>
          </div>
          <span className={`severity-pill is-${severityTone}`}>
            <i aria-hidden="true" />
            {t(severity)}
          </span>
        </div>

        <div className="incidents-form-grid">
          <div className="form-field incidents-field">
            <label htmlFor="staff-access-key" className="incidents-field-label">
              {t('Staff access key')}
            </label>
            <div className="incidents-key-wrap">
              <input
                id="staff-access-key"
                type={showKey ? 'text' : 'password'}
                required
                name="access"
                placeholder={t('Enter staff workspace key')}
              />
              <button
                type="button"
                className="incidents-key-toggle"
                onClick={() => setShowKey((prev) => !prev)}
              >
                {showKey ? t('Hide') : t('Show')}
              </button>
            </div>
          </div>

          <div className="form-field incidents-field incidents-severity-field">
            <span>{t('Severity')}</span>
            <StyledDropdown
              label="Severity"
              value={severity}
              onChange={setSeverity}
              options={SEVERITY_OPTIONS}
            />
          </div>

          <label className="form-field incidents-field is-full">
            <span>{t('Incident title')}</span>
            <input
              required
              name="title"
              placeholder={t('e.g. Chander Gari convoy delayed at Baghaihat')}
            />
          </label>

          <label className="form-field incidents-field is-full">
            <span>{t('Details')}</span>
            <textarea
              required
              name="details"
              rows={4}
              placeholder={t(
                'Describe what happened, current guest status, exact location, and any immediate support needed...',
              )}
            />
          </label>

          <label className="form-field incidents-field is-full">
            <span>{t('Photo evidence (optional)')}</span>
            <span className="incidents-upload-box">
              <input
                type="file"
                name="photo"
                accept="image/jpeg,image/png"
                onChange={(event) => {
                  const file = event.target.files?.[0];
                  setPhotoName(file ? file.name : '');
                }}
              />
              <span className="incidents-upload-hint">
                {t('JPEG or PNG, up to 3 MB')}
              </span>
              {photoName && (
                <span className="incidents-upload-selected">
                  ✓ {t('Attached:')} {photoName}
                </span>
              )}
            </span>
          </label>
        </div>

        <div className="button-row incidents-actions">
          <button type="submit" className="red-button" disabled={busy}>
            {busy ? t('Submitting...') : t('Submit incident report')}
          </button>
          <button
            type="button"
            className="soft-button"
            disabled={busy}
            onClick={(e) => send(e.currentTarget.form!, false)}
          >
            {t('Refresh status')}
          </button>
        </div>

        <p
          role="status"
          className={`incidents-status${isError ? ' is-error' : ''}`}
        >
          {t(message)}
        </p>
      </form>

      {/* Recent Submitted Reports Feed */}
      <section className="incidents-feed-card">
        <div className="incidents-feed-head">
          <div>
            <div className="staff-eyebrow">{t('Activity log')}</div>
            <h2>{t('Submitted reports')}</h2>
          </div>
          <span className="incidents-count-pill">
            {localizeDigits(reports.length)}{' '}
            {reports.length === 1 ? t('report') : t('reports')}
          </span>
        </div>

        {reports.length === 0 ? (
          <p className="incidents-empty">
            {t('No reports loaded yet. Enter your staff access key and click')}{' '}
            <b>{t('Refresh status')}</b> {t('to view recent reports.')}
          </p>
        ) : (
          <div className="incidents-list">
            {reports.map((r) => (
              <article className="incident-record-row" key={r._id}>
                <div>
                  <strong>{r.title}</strong>
                  <small>
                    {localizeDigits(new Date(r.updatedAt).toLocaleString())}
                  </small>
                </div>
                <span
                  className={`status${r.status.toLowerCase() === 'resolved' ? '' : ' warn'}`}
                >
                  {t(r.status)}
                </span>
              </article>
            ))}
          </div>
        )}
      </section>
    </section>
  );
}
