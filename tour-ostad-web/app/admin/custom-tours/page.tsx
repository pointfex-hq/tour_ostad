'use client';

import { useEffect, useMemo, useState } from 'react';
import { AdminShell } from '@/components/admin-shell';
import { StyledDropdown } from '@/components/styled-dropdown';
import { useLanguage } from '@/components/language-provider';
import { apiFetch } from '@/lib/api-client';
import { USE_MOCK_API } from '@/lib/runtime-mode';
import {
  DEFAULT_CUSTOM_REQUESTS,
  readStore,
  STORE_KEYS,
  writeStore,
  type AdminCustomRequest,
} from '@/lib/admin-store';

type CustomTourStatus = 'New' | 'Reviewing' | 'Contacted' | 'Closed';
type CustomTourRequest = Omit<AdminCustomRequest, 'status'> & { status: CustomTourStatus };
type CustomTourDocument = Omit<CustomTourRequest, 'submittedAt'> & {
  submittedAt: string | null;
  additional?: string;
};

const STAGES: CustomTourStatus[] = [
  'New',
  'Reviewing',
  'Contacted',
  'Closed',
];

function badgeClass(status: CustomTourStatus) {
  if (status === 'New') return 'is-new';
  if (status === 'Reviewing') return 'is-amber';
  if (status === 'Contacted') return 'is-sky';
  return 'is-confirmed';
}

function mapCustomTour(document: CustomTourDocument): CustomTourRequest {
  if (!STAGES.includes(document.status)) {
    throw new Error(`Unsupported custom-tour status: ${String(document.status)}`);
  }
  return {
    ...document,
    status: document.status,
    submittedAt: document.submittedAt
      ? new Date(document.submittedAt).toLocaleString()
      : '—',
    adminNotes: document.adminNotes ?? '',
    notes: document.notes ?? document.additional ?? '',
  };
}

function mapDemoRequest(request: AdminCustomRequest): CustomTourRequest {
  return {
    ...request,
    status: request.status === 'New'
      ? 'New'
      : request.status === 'Contacted'
        ? 'Contacted'
        : request.status === 'Quoted'
          ? 'Reviewing'
          : 'Closed',
  };
}

export default function AdminCustomRequestsPage() {
  const { t, formatNumber, localizeDigits } = useLanguage();
  const [requests, setRequests] = useState<CustomTourRequest[]>(() => DEFAULT_CUSTOM_REQUESTS.map(mapDemoRequest));
  const [query, setQuery] = useState('');
  const [stageFilter, setStageFilter] = useState<'All' | CustomTourStatus>('All');
  const [activeId, setActiveId] = useState<string | null>(null);
  const [toast, setToast] = useState('');
  const [error, setError] = useState('');
  const [loading, setLoading] = useState(!USE_MOCK_API);
  const [notesDraft, setNotesDraft] = useState('');

  useEffect(() => {
    if (USE_MOCK_API) {
      const demoRequests = readStore(STORE_KEYS.customRequests, DEFAULT_CUSTOM_REQUESTS);
      setRequests(demoRequests.map(mapDemoRequest));
      return;
    }
    let active = true;
    void apiFetch<CustomTourDocument[]>('/admin/custom-tours', { forceLive: true })
      .then((documents) => {
        if (active) setRequests(documents.map(mapCustomTour));
      })
      .catch((cause: unknown) => {
        if (active) setError(cause instanceof Error ? cause.message : 'Could not load custom tour requests.');
      })
      .finally(() => {
        if (active) setLoading(false);
      });
    return () => {
      active = false;
    };
  }, []);

  async function updateRequest(id: string, patch: Partial<CustomTourRequest>) {
    const current = requests.find((item) => item.id === id);
    if (!current) return;
    setError('');
    try {
      if (!USE_MOCK_API && patch.status !== undefined) {
        await apiFetch('/admin/custom-tours', {
          method: 'PATCH',
          body: JSON.stringify({ id, status: patch.status, previous: current.status }),
          forceLive: true,
        });
      }
      if (!USE_MOCK_API && patch.adminNotes !== undefined) {
        await apiFetch('/admin/custom-tours', {
          method: 'PATCH',
          body: JSON.stringify({ id, adminNotes: patch.adminNotes }),
          forceLive: true,
        });
      }
      const next = requests.map((item) => item.id === id ? { ...item, ...patch } : item);
      setRequests(next);
      if (USE_MOCK_API) writeStore(STORE_KEYS.customRequests, next);
      const updated = next.find((request) => request.id === id);
      if (updated && patch.status) {
        setToast(`Updated ${updated.name}'s request to "${patch.status}".`);
      } else if (updated && patch.adminNotes !== undefined) {
        setToast(`Saved internal notes for ${updated.name}.`);
      }
    } catch (cause) {
      setError(cause instanceof Error ? cause.message : 'Could not save this custom request.');
    }
  }

  const visible = useMemo(() => {
    const needle = query.trim().toLowerCase();
    return requests.filter((r) => {
      if (stageFilter !== 'All' && r.status !== stageFilter) return false;
      if (!needle) return true;
      return [r.name, r.destination, r.email, r.mobile, r.group, r.type, r.status]
        .join(' ')
        .toLowerCase()
        .includes(needle);
    });
  }, [requests, query, stageFilter]);

  const activeRequest = activeId
    ? requests.find((r) => r.id === activeId) ?? null
    : null;

  useEffect(() => {
    if (!activeRequest) return;
    setNotesDraft(activeRequest.adminNotes);
    const prev = document.body.style.overflow;
    document.body.style.overflow = 'hidden';
    const onKey = (e: KeyboardEvent) => {
      if (e.key === 'Escape') setActiveId(null);
    };
    document.addEventListener('keydown', onKey);
    return () => {
      document.body.style.overflow = prev;
      document.removeEventListener('keydown', onKey);
    };
  }, [activeRequest]);

  return (
    <AdminShell
      eyebrow="Tailor-Made Trip Inquiries"
      title="Custom tour requests"
      subtitle="Review custom itinerary requests, track quote stages, and mark requests as confirmed or declined."
      heroAction={
        <div className="admin-hero-stat">
          <strong>{localizeDigits(requests.length)}</strong>
          <span>{t('Latest 50 requests')}</span>
        </div>
      }
    >
      <div className="admin-kpi-grid">
        <div className="admin-kpi-card">
          <div className="admin-kpi-top">
            <span>{t('New requests')}</span>
            <span className="admin-kpi-icon tone-sky">✦</span>
          </div>
          <strong>
            {localizeDigits(requests.filter((r) => r.status === 'New').length)}
          </strong>
          <small>{t('Ready for initial contact')}</small>
        </div>
        <div className="admin-kpi-card">
          <div className="admin-kpi-top">
            <span>{t('Reviewing')}</span>
            <span className="admin-kpi-icon tone-amber">৳</span>
          </div>
          <strong>
            {localizeDigits(
              requests.filter((r) => r.status === 'Reviewing').length,
            )}
          </strong>
          <small>{t('Being reviewed by the team')}</small>
        </div>
        <div className="admin-kpi-card">
          <div className="admin-kpi-top">
            <span>{t('Closed')}</span>
            <span className="admin-kpi-icon tone-mint">✓</span>
          </div>
          <strong>
            {localizeDigits(
              requests.filter((r) => r.status === 'Closed').length,
            )}
          </strong>
          <small>{t('Requests completed or declined')}</small>
        </div>
        <div className="admin-kpi-card">
          <div className="admin-kpi-top">
            <span>{t('Total travellers')}</span>
            <span className="admin-kpi-icon tone-teal">♧</span>
          </div>
          <strong>
            {localizeDigits(
              requests.reduce(
                (sum, r) => sum + r.adults + r.children + r.infants,
                0,
              ),
            )}
          </strong>
          <small>{t('Custom tour requests')}</small>
        </div>
      </div>

      <section className="admin-card">
        <div className="admin-toolbar">
          <div className="admin-search-wrap">
            <span className="admin-search-icon" aria-hidden="true">
              ⌕
            </span>
            <input
              value={query}
              onChange={(e) => setQuery(e.target.value)}
              placeholder={t(
                'Search traveller, destination, group type, or phone...',
              )}
              aria-label={t('Custom requests')}
            />
          </div>

          <div
            className="admin-filter-tabs"
            role="group"
            aria-label={t('Custom requests')}
          >
            {(['All', ...STAGES] as const).map((stage) => (
              <button
                key={stage}
                type="button"
                className={`admin-tab-btn${stageFilter === stage ? ' is-active' : ''}`}
                onClick={() => setStageFilter(stage)}
              >
                {t(stage)}
              </button>
            ))}
          </div>
        </div>

        {loading && <p role="status">{t('Loading custom tour requests…')}</p>}
        {error && <p className="admin-toast is-error" role="alert">{error}</p>}
        {toast && (
          <p className="admin-toast" role="status">
            ✓ {toast}
          </p>
        )}

        <div style={{ display: 'grid', gap: 12 }}>
          {visible.length === 0 ? (
            <p style={{ textAlign: 'center', color: 'var(--muted)', padding: 24 }}>
              {t('No custom requests in this view.')}
            </p>
          ) : (
            visible.map((req, idx) => {
              const serial = `#${localizeDigits(String(idx + 1).padStart(2, '0'))}`;
              const pax = req.adults + req.children + req.infants;
              return (
                <article
                  key={req.id}
                  style={{
                    padding: '16px 18px',
                    borderRadius: 16,
                    border: '1px solid #e0efea',
                    background: '#fbfdfc',
                    display: 'grid',
                    gap: 12,
                  }}
                >
                  <div
                    style={{
                      display: 'flex',
                      alignItems: 'flex-start',
                      justifyContent: 'space-between',
                      gap: 14,
                      flexWrap: 'wrap',
                    }}
                  >
                    <div style={{ display: 'flex', gap: 12, alignItems: 'center' }}>
                      <span
                        style={{
                          width: 38,
                          height: 38,
                          borderRadius: 11,
                          background: '#e3f9f2',
                          color: 'var(--admin-deep)',
                          fontWeight: 800,
                          fontSize: 13,
                          display: 'grid',
                          placeItems: 'center',
                          flexShrink: 0,
                        }}
                      >
                        {serial}
                      </span>
                      <div>
                        <div
                          style={{
                            display: 'flex',
                            alignItems: 'center',
                            gap: 8,
                            flexWrap: 'wrap',
                          }}
                        >
                          <strong style={{ fontSize: 15.5 }}>{req.name}</strong>
                          <span className={`admin-badge ${badgeClass(req.status)}`}>
                            {t(req.status)}
                          </span>
                          <span className="admin-badge">{t(req.group)}</span>
                        </div>
                        <small style={{ color: 'var(--muted)', fontSize: 12.5 }}>
                          ↗ {req.destination} · ◷ {localizeDigits(req.start)}{' '}
                          {t('to')} {localizeDigits(req.end)} ·{' '}
                          {localizeDigits(pax)} {t('travellers')} · ৳{' '}
                          {formatNumber(req.budget)} ({t(req.basis)})
                        </small>
                      </div>
                    </div>

                    <div
                      style={{
                        display: 'flex',
                        alignItems: 'center',
                        gap: 10,
                        flexWrap: 'wrap',
                      }}
                    >
                      <div
                        className="admin-dropdown-field"
                        style={{ width: 165 }}
                      >
                        <StyledDropdown
                          label="Status"
                          value={req.status}
                          options={STAGES}
                          onChange={(nextStatus) =>
                            void updateRequest(req.id, { status: nextStatus as CustomTourStatus })
                          }
                        />
                      </div>
                      <button
                        type="button"
                        className="text-link"
                        onClick={() => {
                          setNotesDraft(req.adminNotes);
                          setActiveId(req.id);
                        }}
                      >
                        {t('Open brief')}
                      </button>
                    </div>
                  </div>

                  {req.notes && (
                    <p
                      style={{
                        margin: 0,
                        fontSize: 13.5,
                        color: '#46615e',
                        lineHeight: 1.5,
                      }}
                    >
                      “{req.notes}”
                    </p>
                  )}

                  <div
                    style={{
                      display: 'flex',
                      gap: 14,
                      flexWrap: 'wrap',
                      fontSize: 12.5,
                      color: 'var(--muted)',
                      paddingTop: 8,
                      borderTop: '1px dashed #e2efeb',
                    }}
                  >
                    <span>☎ {localizeDigits(req.mobile)}</span>
                    <span>✉ {req.email}</span>
                    <span>✦ {req.stay}</span>
                    <span>↗ {req.transport}</span>
                    <span style={{ marginLeft: 'auto' }}>
                      {localizeDigits(req.submittedAt)}
                    </span>
                  </div>
                </article>
              );
            })
          )}
        </div>
      </section>

      {/* Full Custom Request Brief Modal */}
      {activeRequest && (
        <div
          className="admin-modal-backdrop"
          role="presentation"
          onClick={(e) => {
            if (e.target === e.currentTarget) setActiveId(null);
          }}
        >
          <div
            className="admin-modal"
            role="dialog"
            aria-modal="true"
            aria-labelledby="custom-req-modal-title"
          >
            <div className="admin-modal-header">
              <div>
                <span className="admin-hero-badge">
                  <i aria-hidden="true" /> {activeRequest.status} ·{' '}
                  {activeRequest.group}
                </span>
                <h3 id="custom-req-modal-title">{activeRequest.name}</h3>
                <p>
                  {activeRequest.destination} · Submitted{' '}
                  {activeRequest.submittedAt}
                </p>
              </div>
              <button
                type="button"
                className="admin-modal-close"
                aria-label="Close request brief"
                onClick={() => setActiveId(null)}
              >
                ×
              </button>
            </div>

            <div className="admin-modal-body">
              <div className="admin-modal-section is-highlight">
                <div className="admin-modal-section-title">
                  Trip specifications &amp; budget
                </div>
                <div className="admin-info-grid">
                  <div>
                    <span>Destination</span>
                    <strong>{activeRequest.destination}</strong>
                  </div>
                  <div>
                    <span>Preferred dates</span>
                    <strong>
                      {activeRequest.start} – {activeRequest.end}{' '}
                      {activeRequest.flexible ? '(Flexible)' : '(Fixed)'}
                    </strong>
                  </div>
                  <div>
                    <span>Travellers</span>
                    <strong>
                      {activeRequest.adults} Adults, {activeRequest.children}{' '}
                      Children, {activeRequest.infants} Infants
                    </strong>
                  </div>
                  <div>
                    <span>Budget target</span>
                    <strong>
                      ৳ {activeRequest.budget.toLocaleString()} (
                      {activeRequest.basis})
                    </strong>
                  </div>
                  <div>
                    <span>Stay &amp; style</span>
                    <strong>
                      {activeRequest.stay} · {activeRequest.type}
                    </strong>
                  </div>
                  <div>
                    <span>Transport preference</span>
                    <strong>{activeRequest.transport}</strong>
                  </div>
                </div>
              </div>

              <div className="admin-modal-section">
                <div className="admin-modal-section-title">
                  Traveller contact &amp; notes
                </div>
                <div className="admin-info-grid">
                  <div>
                    <span>Phone</span>
                    <strong>
                      <a
                        href={`tel:${activeRequest.mobile.replace(/\s+/g, '')}`}
                      >
                        {activeRequest.mobile}
                      </a>
                    </strong>
                  </div>
                  <div>
                    <span>Email</span>
                    <strong>
                      <a href={`mailto:${activeRequest.email}`}>
                        {activeRequest.email}
                      </a>
                    </strong>
                  </div>
                  <div style={{ gridColumn: '1 / -1' }}>
                    <span>Customer request notes</span>
                    <strong>{activeRequest.notes || 'None provided'}</strong>
                  </div>
                </div>
              </div>

              <div className="admin-modal-section is-amber">
                <div className="admin-modal-section-title">
                  Admin quote &amp; follow-up notes
                </div>
                <label className="admin-field">
                  <span>Internal follow-up note</span>
                  <textarea
                    rows={3}
                    value={notesDraft}
                    placeholder="Record quoted price, assigned guide, or call summary..."
                    onChange={(e) => setNotesDraft(e.target.value)}
                    onBlur={() => {
                      if (notesDraft !== activeRequest.adminNotes) {
                        void updateRequest(activeRequest.id, { adminNotes: notesDraft });
                      }
                    }}
                  />
                </label>
              </div>
            </div>

            <div className="admin-modal-footer">
              <a
                className="soft-button"
                href={`mailto:${activeRequest.email}?subject=${encodeURIComponent(`Your Tour Ostad Custom Trip Proposal — ${activeRequest.destination}`)}`}
              >
                ✉ Email quote to traveller
              </a>
              <button
                type="button"
                className="primary-button"
                onClick={() => setActiveId(null)}
              >
                Done
              </button>
            </div>
          </div>
        </div>
      )}
    </AdminShell>
  );
}
