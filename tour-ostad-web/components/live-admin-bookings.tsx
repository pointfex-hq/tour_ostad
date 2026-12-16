'use client';

import { useCallback, useEffect, useMemo, useState } from 'react';
import { AdminShell, AdminTable } from '@/components/admin-shell';
import { useLanguage } from '@/components/language-provider';
import { apiFetch, type ApiError } from '@/lib/api-client';

type Booking = {
  id: string;
  reference: string;
  customerName: string;
  email: string;
  mobile: string;
  tourTitle: string;
  destination: string;
  departureDate: string;
  endDate: string;
  adults: number;
  children: number;
  infants: number;
  totalBdt: number;
  status: 'Review Queue' | 'Confirmed' | 'Cancelled' | 'Completed' | 'Rejected';
  sslTransactionId: string;
  sslChannel: string;
  bookedAt: string;
  roomAssignment: string;
  notes: string;
  paymentStatus: string;
};

type Action = 'approve' | 'reject' | 'cancel';
type Tab = 'All' | 'Queue' | 'Confirmed' | 'Cancelled';

function getErrorMessage(cause: unknown) {
  if (cause && typeof cause === 'object' && 'error' in cause) {
    return (cause as ApiError).error.message;
  }
  return cause instanceof Error ? cause.message : 'Booking operation failed.';
}

function badgeClass(status: Booking['status']) {
  if (status === 'Confirmed' || status === 'Completed') return 'is-confirmed';
  if (status === 'Review Queue') return 'is-amber';
  return 'is-cancelled';
}

export function LiveAdminBookings() {
  const { t, formatNumber, localizeDigits } = useLanguage();
  const [bookings, setBookings] = useState<Booking[]>([]);
  const [query, setQuery] = useState('');
  const [tab, setTab] = useState<Tab>('All');
  const [activeId, setActiveId] = useState<string | null>(null);
  const [action, setAction] = useState<Action | null>(null);
  const [reason, setReason] = useState('');
  const [loading, setLoading] = useState(true);
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState('');
  const [notice, setNotice] = useState('');

  const load = useCallback(async () => {
    setLoading(true);
    setError('');
    try {
      setBookings(await apiFetch<Booking[]>('/admin/bookings', { forceLive: true }));
    } catch (cause) {
      setError(getErrorMessage(cause));
    } finally {
      setLoading(false);
    }
  }, []);

  useEffect(() => { void load(); }, [load]);

  const visible = useMemo(() => {
    const needle = query.trim().toLowerCase();
    return bookings.filter((booking) => {
      if (tab === 'Queue' && booking.status !== 'Review Queue') return false;
      if (tab === 'Confirmed' && !['Confirmed', 'Completed'].includes(booking.status)) return false;
      if (tab === 'Cancelled' && !['Cancelled', 'Rejected'].includes(booking.status)) return false;
      if (!needle) return true;
      return [booking.reference, booking.customerName, booking.tourTitle, booking.sslTransactionId, booking.mobile, booking.status]
        .join(' ')
        .toLowerCase()
        .includes(needle);
    });
  }, [bookings, query, tab]);

  const active = activeId ? bookings.find((booking) => booking.id === activeId) ?? null : null;
  const queueCount = bookings.filter((booking) => booking.status === 'Review Queue').length;
  const confirmedCount = bookings.filter((booking) => ['Confirmed', 'Completed'].includes(booking.status)).length;
  const confirmedRevenue = bookings.filter((booking) => ['Confirmed', 'Completed'].includes(booking.status)).reduce((sum, booking) => sum + booking.totalBdt, 0);
  const cancelledCount = bookings.filter((booking) => ['Cancelled', 'Rejected'].includes(booking.status)).length;

  async function submitAction() {
    if (!active || !action || busy) return;
    if ((action === 'reject' || action === 'cancel') && reason.trim().length < 5) {
      setError(t('Please provide a reason of at least 5 characters.'));
      return;
    }
    setBusy(true);
    setError('');
    setNotice('');
    try {
      await apiFetch(`/admin/bookings/${active.id}/${action}`, {
        method: 'POST',
        body: JSON.stringify(action === 'approve' ? {} : { reason: reason.trim() }),
        idempotencyKey: crypto.randomUUID(),
        forceLive: true,
      });
      setNotice(t(`Booking #${active.reference} updated successfully.`));
      setAction(null);
      setReason('');
      await load();
    } catch (cause) {
      setError(getErrorMessage(cause));
    } finally {
      setBusy(false);
    }
  }

  return (
    <AdminShell
      eyebrow="Bookings & payment settlement"
      title="Bookings queue"
      subtitle="Live bookings and payment status from MongoDB. Approvals, rejections, and cancellations use the audited booking state transitions."
      heroAction={<button type="button" className="admin-hero-cta" onClick={() => setTab('Queue')}>{t('Review payment queue')} ({localizeDigits(queueCount)})</button>}
    >
      <div className="admin-kpi-grid">
        <div className="admin-kpi-card"><div className="admin-kpi-top"><span>{t('Latest bookings')}</span><span className="admin-kpi-icon tone-teal">▤</span></div><strong>{localizeDigits(bookings.length)}</strong><small>{t('Most recent 100 records')}</small></div>
        <div className="admin-kpi-card"><div className="admin-kpi-top"><span>{t('Confirmed revenue')}</span><span className="admin-kpi-icon tone-mint">৳</span></div><strong>৳ {formatNumber(confirmedRevenue)}</strong><small>{localizeDigits(confirmedCount)} {t('confirmed/completed')}</small></div>
        <div className="admin-kpi-card"><div className="admin-kpi-top"><span>{t('Review queue')}</span><span className="admin-kpi-icon tone-amber">◷</span></div><strong>{localizeDigits(queueCount)}</strong><small>{t('Pending admin decision')}</small></div>
        <div className="admin-kpi-card"><div className="admin-kpi-top"><span>{t('Cancelled / rejected')}</span><span className="admin-kpi-icon tone-coral">×</span></div><strong>{localizeDigits(cancelledCount)}</strong><small>{t('Updated booking records')}</small></div>
      </div>

      <section className="admin-card">
        <div className="admin-toolbar">
          <div className="admin-search-wrap"><span className="admin-search-icon" aria-hidden="true">⌕</span><input value={query} onChange={(event) => setQuery(event.target.value)} placeholder={t('Search reference, customer, tour, or transaction ID…')} aria-label={t('Bookings')} /></div>
          <div className="admin-filter-tabs" role="group" aria-label={t('Booking status')}>
            {(['All', 'Queue', 'Confirmed', 'Cancelled'] as const).map((value) => <button key={value} type="button" className={`admin-tab-btn${tab === value ? ' is-active' : ''}`} onClick={() => setTab(value)}>{t(value)}</button>)}
            <button type="button" className="soft-button" onClick={() => void load()} disabled={loading}>{t('Refresh')}</button>
          </div>
        </div>
        {error && <p className="admin-toast is-error" role="alert">{error}</p>}
        {notice && <p className="admin-toast" role="status">{notice}</p>}
        {loading && <p role="status">{t('Loading bookings…')}</p>}
        <AdminTable>
          <thead><tr><th>{t('Reference')}</th><th>{t('Customer')}</th><th>{t('Tour & departure')}</th><th>{t('Travellers')}</th><th>{t('Total')}</th><th>{t('Status')}</th><th>{t('Action')}</th></tr></thead>
          <tbody>{visible.length === 0
            ? <tr><td colSpan={7} style={{ textAlign: 'center', padding: 28 }}>{t('No matching bookings.')}</td></tr>
            : visible.map((booking) => <tr key={booking.id}>
                <td><b>#{booking.reference}</b><small>{new Date(booking.bookedAt).toLocaleDateString()}</small></td>
                <td><b>{booking.customerName}</b><small>{booking.mobile}</small></td>
                <td><b>{booking.tourTitle}</b><small>{booking.departureDate === '—' ? '—' : new Date(booking.departureDate).toLocaleDateString()}</small></td>
                <td>{localizeDigits(booking.adults)}A · {localizeDigits(booking.children)}C · {localizeDigits(booking.infants)}I</td>
                <td><b>৳ {formatNumber(booking.totalBdt)}</b><small>{booking.sslChannel}</small></td>
                <td><span className={`admin-badge ${badgeClass(booking.status)}`}>{t(booking.status)}</span></td>
                <td><button type="button" className="text-link" onClick={() => { setActiveId(booking.id); setAction(null); setReason(''); }}>{t('Open')}</button></td>
              </tr>)}</tbody>
        </AdminTable>
      </section>

      {active && <div className="admin-modal-backdrop" role="presentation" onClick={(event) => { if (event.target === event.currentTarget) setActiveId(null); }}>
        <div className="admin-modal" role="dialog" aria-modal="true" aria-labelledby="live-booking-title">
          <div className="admin-modal-header"><div><span className="admin-hero-badge">#{active.reference} · {active.status}</span><h3 id="live-booking-title">{active.customerName}</h3><p>{active.tourTitle} · {new Date(active.bookedAt).toLocaleString()}</p></div><button type="button" className="admin-modal-close" onClick={() => setActiveId(null)} aria-label={t('Close')}>×</button></div>
          <div className="admin-modal-body">
            <div className="admin-modal-section is-highlight"><div className="admin-modal-section-title">{t('Payment and booking')}</div><div className="admin-info-grid">
              <div><span>{t('Total amount')}</span><strong>৳ {formatNumber(active.totalBdt)}</strong></div><div><span>{t('Payment status')}</span><strong>{active.paymentStatus}</strong></div><div><span>{t('Transaction ID')}</span><strong>{active.sslTransactionId}</strong></div><div><span>{t('Destination')}</span><strong>{active.destination}</strong></div><div><span>{t('Departure')}</span><strong>{active.departureDate} – {active.endDate}</strong></div><div><span>{t('Group')}</span><strong>{active.adults} adults, {active.children} children, {active.infants} infants</strong></div>
            </div></div>
            <div className="admin-modal-section"><div className="admin-modal-section-title">{t('Customer contact')}</div><div className="admin-info-grid"><div><span>{t('Mobile')}</span><strong><a href={`tel:${active.mobile}`}>{active.mobile}</a></strong></div><div><span>{t('Email')}</span><strong><a href={`mailto:${active.email}`}>{active.email}</a></strong></div><div><span>{t('Room assignment')}</span><strong>{active.roomAssignment}</strong></div></div></div>
            {active.notes && <div className="admin-modal-section is-amber"><div className="admin-modal-section-title">{t('Latest status note')}</div><p>{active.notes}</p></div>}
            {action && action !== 'approve' && <label className="admin-field"><span>{action === 'reject' ? t('Rejection reason') : t('Cancellation reason')}</span><textarea rows={3} value={reason} onChange={(event) => setReason(event.target.value)} minLength={5} maxLength={500} required placeholder={t('Explain the reason for this booking decision.')} /></label>}
            {error && <p className="admin-toast is-error" role="alert">{error}</p>}
          </div>
          <div className="admin-modal-footer">
            {action ? <><button type="button" className="soft-button" disabled={busy} onClick={() => { setAction(null); setReason(''); }}>{t('Keep booking')}</button><button type="button" className={action === 'approve' ? 'primary-button' : 'red-button'} disabled={busy || (action !== 'approve' && reason.trim().length < 5)} onClick={() => void submitAction()}>{busy ? t('Saving…') : action === 'approve' ? t('Confirm approval') : action === 'reject' ? t('Confirm rejection') : t('Confirm cancellation')}</button></>
              : <><button type="button" className="soft-button" onClick={() => setActiveId(null)}>{t('Close')}</button>{active.status === 'Review Queue' && <><button type="button" className="primary-button" onClick={() => setAction('approve')}>{t('Approve & confirm')}</button><button type="button" className="red-button" onClick={() => setAction('reject')}>{t('Reject')}</button></>}{!['Cancelled', 'Rejected', 'Completed'].includes(active.status) && <button type="button" className="red-button" onClick={() => setAction('cancel')}>{t('Cancel booking')}</button>}</>}
          </div>
        </div>
      </div>}
    </AdminShell>
  );
}
