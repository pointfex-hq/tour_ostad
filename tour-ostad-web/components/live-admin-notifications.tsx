'use client';

import { useCallback, useEffect, useMemo, useState } from 'react';
import { AdminShell } from '@/components/admin-shell';
import { useLanguage } from '@/components/language-provider';
import { apiFetch, type ApiError } from '@/lib/api-client';

type NotificationLog = {
  id: string;
  recipient: string;
  eventId: string;
  subjectType: string;
  subjectId: string;
  templateKey: string;
  channel: 'InApp' | 'Email' | 'SMS' | 'WhatsApp';
  status: 'Queued' | 'Sending' | 'Sent' | 'Failed' | 'Read';
  attemptCount: number;
  maxAttempts: number;
  retryEligible: boolean;
  nextAttemptAt: string | null;
  sentAt: string | null;
  failureReason: string | null;
  errorCode: string | null;
  providerMessageId: string | null;
  createdAt: string;
  updatedAt: string;
};

const STATUSES = ['', 'Queued', 'Sending', 'Sent', 'Failed', 'Read'] as const;
const CHANNELS = ['', 'InApp', 'Email', 'SMS', 'WhatsApp'] as const;

function errorMessage(cause: unknown) {
  if (cause && typeof cause === 'object' && 'error' in cause) {
    const error = (cause as ApiError).error;
    return error.message || 'The notification request failed.';
  }
  return cause instanceof Error ? cause.message : 'The notification request failed.';
}

function statusClass(status: NotificationLog['status']) {
  if (status === 'Sent' || status === 'Read') return 'is-teal';
  if (status === 'Failed') return 'is-cancelled';
  if (status === 'Queued') return 'is-amber';
  return 'is-sky';
}

export function LiveAdminNotifications() {
  const { t, localizeDigits } = useLanguage();
  const [items, setItems] = useState<NotificationLog[]>([]);
  const [status, setStatus] = useState<(typeof STATUSES)[number]>('');
  const [channel, setChannel] = useState<(typeof CHANNELS)[number]>('');
  const [query, setQuery] = useState('');
  const [loading, setLoading] = useState(true);
  const [busyId, setBusyId] = useState('');
  const [error, setError] = useState('');
  const [notice, setNotice] = useState('');

  const load = useCallback(async () => {
    setLoading(true);
    setError('');
    const params = new URLSearchParams({ page: '1', pageSize: '100' });
    if (status) params.set('status', status);
    if (channel) params.set('channel', channel);
    try {
      const result = await apiFetch<NotificationLog[]>(`/admin/notifications?${params}`, { forceLive: true });
      setItems(result);
    } catch (cause) {
      setError(errorMessage(cause));
    } finally {
      setLoading(false);
    }
  }, [status, channel]);

  useEffect(() => {
    void load();
  }, [load]);

  const visible = useMemo(() => {
    const needle = query.trim().toLowerCase();
    if (!needle) return items;
    return items.filter((item) =>
      [item.recipient, item.eventId, item.subjectType, item.subjectId, item.templateKey, item.channel, item.status]
        .join(' ')
        .toLowerCase()
        .includes(needle),
    );
  }, [items, query]);

  async function retry(item: NotificationLog) {
    setBusyId(item.id);
    setError('');
    setNotice('');
    try {
      await apiFetch(`/admin/notifications/${item.id}/retry`, { method: 'POST', forceLive: true });
      setNotice(t('Notification retry queued.'));
      await load();
    } catch (cause) {
      setError(errorMessage(cause));
    } finally {
      setBusyId('');
    }
  }

  const failedCount = items.filter((item) => item.status === 'Failed').length;
  const queuedCount = items.filter((item) => item.status === 'Queued' || item.status === 'Sending').length;

  return (
    <AdminShell
      eyebrow="Database delivery log"
      title="Admin notifications"
      subtitle="Review real notification delivery attempts and retry eligible failed messages. Read/dismiss controls are not shown because this is a delivery log, not a local inbox."
      heroAction={<div className="admin-hero-stat"><strong>{localizeDigits(failedCount)}</strong><span>{t('Failed deliveries')}</span></div>}
    >
      <div className="admin-kpi-grid">
        <div className="admin-kpi-card"><div className="admin-kpi-top"><span>{t('Failed deliveries')}</span><span className="admin-kpi-icon tone-coral">!</span></div><strong>{localizeDigits(failedCount)}</strong><small>{t('Retry only when eligible')}</small></div>
        <div className="admin-kpi-card"><div className="admin-kpi-top"><span>{t('Queued')}</span><span className="admin-kpi-icon tone-amber">◌</span></div><strong>{localizeDigits(queuedCount)}</strong><small>{t('Queued or currently sending')}</small></div>
        <div className="admin-kpi-card"><div className="admin-kpi-top"><span>{t('Log entries')}</span><span className="admin-kpi-icon tone-sky">▤</span></div><strong>{localizeDigits(items.length)}</strong><small>{t('Latest 100 matching records')}</small></div>
      </div>

      <section className="admin-card">
        <div className="admin-toolbar">
          <div className="admin-search-wrap">
            <span className="admin-search-icon" aria-hidden="true">⌕</span>
            <input value={query} onChange={(event) => setQuery(event.target.value)} placeholder={t('Search recipient, event, subject, or template…')} aria-label={t('Search notification logs')} />
          </div>
          <div className="admin-filter-controls">
            <label>{t('Status')}
              <select value={status} onChange={(event) => setStatus(event.target.value as (typeof STATUSES)[number])}>
                {STATUSES.map((value) => <option key={value} value={value}>{value || t('All statuses')}</option>)}
              </select>
            </label>
            <label>{t('Channel')}
              <select value={channel} onChange={(event) => setChannel(event.target.value as (typeof CHANNELS)[number])}>
                {CHANNELS.map((value) => <option key={value} value={value}>{value || t('All channels')}</option>)}
              </select>
            </label>
            <button type="button" className="soft-button" onClick={() => void load()} disabled={loading}>{t('Refresh')}</button>
          </div>
        </div>
        {error && <p className="admin-toast is-error" role="alert">{error}</p>}
        {notice && <p className="admin-toast" role="status">{notice}</p>}
        {loading && <p role="status">{t('Loading notification logs…')}</p>}
        {!loading && visible.length === 0 && <p>{t('No notification logs match these filters.')}</p>}
        {visible.length > 0 && (
          <div className="admin-table-wrap">
            <table className="admin-table">
              <thead><tr><th>{t('Event / template')}</th><th>{t('Recipient')}</th><th>{t('Channel')}</th><th>{t('Status')}</th><th>{t('Attempts')}</th><th>{t('Created')}</th><th>{t('Action')}</th></tr></thead>
              <tbody>{visible.map((item) => (
                <tr key={item.id}>
                  <td><b>{item.eventId}</b><small>{item.templateKey} · {item.subjectType} #{item.subjectId}</small>{item.failureReason && <small className="admin-error-text">{item.failureReason}</small>}</td>
                  <td>{item.recipient}</td>
                  <td>{item.channel}</td>
                  <td><span className={`admin-badge ${statusClass(item.status)}`}>{item.status}</span></td>
                  <td>{localizeDigits(item.attemptCount)}/{localizeDigits(item.maxAttempts)}</td>
                  <td>{new Date(item.createdAt).toLocaleString()}</td>
                  <td>{item.retryEligible
                    ? <button type="button" className="admin-row-btn" disabled={busyId === item.id} onClick={() => void retry(item)}>{busyId === item.id ? t('Queueing…') : t('Retry')}</button>
                    : <span className="admin-muted">{item.status === 'Failed' ? t('Retry limit reached') : '—'}</span>}</td>
                </tr>
              ))}</tbody>
            </table>
          </div>
        )}
      </section>
    </AdminShell>
  );
}
