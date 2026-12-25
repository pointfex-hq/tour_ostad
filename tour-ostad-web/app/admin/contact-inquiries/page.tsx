'use client';

import { useEffect, useState } from 'react';
import Link from 'next/link';
import { AdminShell } from '@/components/admin-shell';
import { useLanguage } from '@/components/language-provider';
import { StyledDropdown } from '@/components/styled-dropdown';
import { apiFetch } from '@/lib/api-client';
import './contact-inquiries.css';

type ContactInquiry = {
  id: string;
  name: string;
  email: string;
  mobile?: string;
  topic: string;
  message: string;
  status: 'New' | 'InProgress' | 'Resolved';
  adminNotes: string;
  createdAt: string;
};

const STATUSES: ContactInquiry['status'][] = ['New', 'InProgress', 'Resolved'];
const STATUS_LABELS: Record<ContactInquiry['status'], string> = {
  New: 'New',
  InProgress: 'In progress',
  Resolved: 'Resolved',
};
const FILTER_OPTIONS = ['All inquiries', 'New', 'In progress', 'Resolved'] as const;
type InquiryFilter = (typeof FILTER_OPTIONS)[number];

function errorMessage(error: unknown): string {
  if (
    typeof error === 'object'
    && error !== null
    && 'error' in error
    && typeof error.error === 'object'
    && error.error !== null
    && 'message' in error.error
    && typeof error.error.message === 'string'
  ) {
    return error.error.message;
  }
  return error instanceof Error ? error.message : 'Could not complete the request.';
}

export default function AdminContactInquiriesPage() {
  const { t } = useLanguage();
  const [records, setRecords] = useState<ContactInquiry[]>([]);
  const [savedRecords, setSavedRecords] = useState<ContactInquiry[]>([]);
  const [loading, setLoading] = useState(true);
  const [loadError, setLoadError] = useState('');
  const [saveError, setSaveError] = useState('');
  const [notice, setNotice] = useState('');
  const [savingId, setSavingId] = useState('');
  const [reload, setReload] = useState(0);
  const [search, setSearch] = useState('');
  const [statusFilter, setStatusFilter] = useState<InquiryFilter>('All inquiries');

  useEffect(() => {
    const controller = new AbortController();
    setLoading(true);
    setLoadError('');
    apiFetch<ContactInquiry[]>('/admin/contact-inquiries', {
      forceLive: true,
      refreshSessionOnUnauthorized: true,
      signal: controller.signal,
    })
      .then((items) => {
        if (!controller.signal.aborted) {
          setRecords(items);
          setSavedRecords(items);
        }
      })
      .catch((reason: unknown) => {
        if (!controller.signal.aborted) setLoadError(errorMessage(reason));
      })
      .finally(() => {
        if (!controller.signal.aborted) setLoading(false);
      });
    return () => controller.abort();
  }, [reload]);

  function updateRecord(id: string, patch: Partial<ContactInquiry>) {
    setRecords((items) => items.map((item) => item.id === id ? { ...item, ...patch } : item));
    setNotice('');
    setSaveError('');
  }

  function hasUnsavedChanges(record: ContactInquiry) {
    const saved = savedRecords.find((item) => item.id === record.id);
    return Boolean(saved && (saved.status !== record.status || saved.adminNotes !== record.adminNotes));
  }

  const hasPendingChanges = records.some(hasUnsavedChanges);
  const normalizedSearch = search.trim().toLowerCase();
  const visibleRecords = records.filter((record) => {
    if (
      statusFilter !== 'All inquiries'
      && !STATUSES.some((status) => STATUS_LABELS[status] === statusFilter && record.status === status)
    ) return false;
    if (!normalizedSearch) return true;
    return [
      record.name,
      record.email,
      record.mobile ?? '',
      record.topic,
      record.message,
      record.adminNotes,
    ].some((value) => value.toLowerCase().includes(normalizedSearch));
  });

  function changeStatusFilter(value: string) {
    const selected = FILTER_OPTIONS.find((option) => option === value);
    if (selected) setStatusFilter(selected);
  }

  function discardChanges(record: ContactInquiry) {
    const saved = savedRecords.find((item) => item.id === record.id);
    if (!saved) return;
    setRecords((items) => items.map((item) => item.id === record.id ? saved : item));
    setNotice('');
    setSaveError('');
  }

  async function save(record: ContactInquiry) {
    setSavingId(record.id);
    setSaveError('');
    setNotice('');
    try {
      const result = await apiFetch<Pick<ContactInquiry, 'id' | 'status' | 'adminNotes'>>('/admin/contact-inquiries', {
        method: 'PATCH',
        forceLive: true,
        body: JSON.stringify({
          id: record.id,
          status: record.status,
          adminNotes: record.adminNotes,
        }),
      });
      const saved = { ...record, status: result.status, adminNotes: result.adminNotes };
      setRecords((items) => items.map((item) => item.id === saved.id ? saved : item));
      setSavedRecords((items) => items.map((item) => item.id === saved.id ? saved : item));
      setNotice(t('Inquiry updated successfully.'));
    } catch (reason) {
      setSaveError(errorMessage(reason));
    } finally {
      setSavingId('');
    }
  }

  return (
    <AdminShell
      eyebrow="Customer messages"
      title="Contact inquiries"
      subtitle="Review messages submitted through the public contact form and track follow-up in MongoDB."
      heroAction={
        <div className="admin-hero-stat">
          <strong>{records.length}</strong>
          <span>{t('Recent inquiries')}</span>
        </div>
      }
    >
      {loadError && (
        <div className="form-error" role="alert">
          <p>{t(loadError)}</p>
          <button type="button" className="soft-button" onClick={() => setReload((value) => value + 1)}>
            {t('Retry')}
          </button>
        </div>
      )}
      {saveError && <div className="form-error" role="alert"><p>{t(saveError)}</p></div>}
      {notice && <p className="admin-toast" role="status">✓ {notice}</p>}
      {loading ? (
        <section className="admin-card" aria-live="polite">{t('Loading contact inquiries…')}</section>
      ) : loadError ? null : records.length === 0 ? (
        <section className="admin-card contact-inquiry-empty">
          <h2>{t('No contact inquiries yet')}</h2>
          <p>{t('Submissions from the public contact page are saved here. Open the form to send a test inquiry and confirm the inbox connection.')}</p>
          <Link className="primary-button" href="/contact" target="_blank" rel="noreferrer">
            {t('Open public contact form')}
          </Link>
        </section>
      ) : (
        <>
          <div className="contact-inquiry-summary">
            {STATUSES.map((status) => (
              <section className="admin-card" key={status}>
                <span>{t(STATUS_LABELS[status])}</span>
                <strong>{savedRecords.filter((record) => record.status === status).length}</strong>
              </section>
            ))}
          </div>
          <section className="admin-card contact-inquiry-toolbar">
            <div className="contact-inquiry-filters">
              <label className="admin-field">
                <span>{t('Search inquiries')}</span>
                <input
                  type="search"
                  value={search}
                  placeholder={t('Search by name, email, topic, or message')}
                  onChange={(event) => setSearch(event.target.value)}
                />
              </label>
              <StyledDropdown
                label="Filter by status"
                value={statusFilter}
                options={[...FILTER_OPTIONS]}
                onChange={changeStatusFilter}
              />
              <div className="contact-inquiry-toolbar-action">
                <span>{visibleRecords.length} / {records.length} {t('shown')}</span>
                <button
                  type="button"
                  className="soft-button"
                  disabled={loading || hasPendingChanges}
                  onClick={() => setReload((value) => value + 1)}
                >
                  {t('Refresh inquiries')}
                </button>
              </div>
            </div>
            {hasPendingChanges && <p className="contact-inquiry-unsaved">{t('Save or discard changes before refreshing.')}</p>}
          </section>
          {visibleRecords.length === 0 ? (
            <section className="admin-card contact-inquiry-empty">
              <h2>{t('No inquiries match your search or filters.')}</h2>
              <button
                type="button"
                className="soft-button"
                onClick={() => {
                  setSearch('');
                  setStatusFilter('All inquiries');
                }}
              >
                {t('Clear filters')}
              </button>
            </section>
          ) : (
            <div className="contact-inquiry-list">
              {visibleRecords.map((record) => {
                const isDirty = hasUnsavedChanges(record);
                const replySubject = encodeURIComponent(`${t('Re: contact inquiry')} - ${record.topic}`);
                return (
                  <section className="admin-card" key={record.id}>
                    <div className="admin-card-head contact-inquiry-card-head">
                      <div>
                        <div className="admin-card-eyebrow">{t(record.topic)}</div>
                        <h2>{record.name}</h2>
                        <p>
                          <a href={`mailto:${record.email}`}>{record.email}</a>
                          {record.mobile && <> · <a href={`tel:${record.mobile.replace(/[^\d+]/g, '')}`}>{record.mobile}</a></>}
                          {' · '}{new Date(record.createdAt).toLocaleString()}
                        </p>
                      </div>
                      <div className="contact-inquiry-card-actions">
                        <span className={`admin-badge ${record.status === 'Resolved' ? 'is-completed' : record.status === 'New' ? 'is-amber' : 'is-teal'}`}>
                          {t(STATUS_LABELS[record.status])}
                        </span>
                        <a className="soft-button" href={`mailto:${record.email}?subject=${replySubject}`}>
                          {t('Reply by email')}
                        </a>
                      </div>
                    </div>
                    <p className="contact-inquiry-message">{record.message}</p>
                    <fieldset className="contact-inquiry-fields" disabled={savingId === record.id}>
                      <div className="admin-form-grid">
                        <StyledDropdown
                          className="contact-inquiry-status-dropdown"
                          label="Follow-up status"
                          value={STATUS_LABELS[record.status]}
                          options={STATUSES.map((status) => STATUS_LABELS[status])}
                          onChange={(value) => {
                            const status = STATUSES.find((candidate) => STATUS_LABELS[candidate] === value);
                            if (status) updateRecord(record.id, { status });
                          }}
                        />
                        <label className="admin-field is-full">
                          <span>{t('Internal notes')}</span>
                          <textarea
                            rows={3}
                            maxLength={2000}
                            value={record.adminNotes}
                            placeholder={t('Add an internal follow-up note')}
                            onChange={(event) => updateRecord(record.id, { adminNotes: event.target.value })}
                          />
                        </label>
                      </div>
                    </fieldset>
                    <div className="contact-inquiry-save-actions">
                      {isDirty && <span className="contact-inquiry-unsaved">{t('Unsaved changes')}</span>}
                      {isDirty && (
                        <button
                          type="button"
                          className="soft-button"
                          disabled={savingId === record.id}
                          onClick={() => discardChanges(record)}
                        >
                          {t('Discard changes')}
                        </button>
                      )}
                      {isDirty ? (
                        <button
                          type="button"
                          className="primary-button"
                          disabled={savingId === record.id}
                          onClick={() => void save(record)}
                        >
                          {savingId === record.id ? t('Saving…') : t('Save follow-up')}
                        </button>
                      ) : <span className="contact-inquiry-saved">{t('Saved')}</span>}
                    </div>
                  </section>
                );
              })}
            </div>
          )}
        </>
      )}
    </AdminShell>
  );
}
