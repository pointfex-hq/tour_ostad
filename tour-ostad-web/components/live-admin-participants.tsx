'use client';

import { useCallback, useEffect, useMemo, useState } from 'react';
import { AdminShell, AdminTable } from '@/components/admin-shell';
import { StyledDropdown } from '@/components/styled-dropdown';
import { useLanguage } from '@/components/language-provider';
import { apiFetch, type ApiError } from '@/lib/api-client';

type Participant = {
  id: string;
  bookingId: string;
  bookingRef: string;
  bookingStatus: string;
  name: string;
  passengerType: string;
  mobile: string;
  email: string;
  tourTitle: string;
  destination: string;
  departureDate: string | null;
  endDate: string | null;
  meetingPoint: string;
  groupSize: number;
  roomLabel: string;
  seatLabel: string;
  arrivalStatus: 'Pending' | 'Present' | 'Absent';
  paymentStatus: string;
  emergencyContact: { name: string; mobile: string } | null;
  registeredAt: string | null;
};

function getErrorMessage(cause: unknown) {
  if (cause && typeof cause === 'object' && 'error' in cause) {
    return (cause as ApiError).error.message;
  }
  return cause instanceof Error ? cause.message : 'Participant operation failed.';
}

function dateLabel(value: string | null) {
  return value ? new Date(value).toLocaleDateString() : '—';
}

export function LiveAdminParticipants() {
  const { t, localizeDigits } = useLanguage();
  const [participants, setParticipants] = useState<Participant[]>([]);
  const [query, setQuery] = useState('');
  const [tourFilter, setTourFilter] = useState('All tours');
  const [activeId, setActiveId] = useState<string | null>(null);
  const [cancelReason, setCancelReason] = useState('');
  const [confirmCancel, setConfirmCancel] = useState(false);
  const [loading, setLoading] = useState(true);
  const [busy, setBusy] = useState('');
  const [error, setError] = useState('');
  const [notice, setNotice] = useState('');

  const load = useCallback(async () => {
    setLoading(true);
    setError('');
    try {
      setParticipants(await apiFetch<Participant[]>('/admin/participants', { forceLive: true }));
    } catch (cause) {
      setError(getErrorMessage(cause));
    } finally {
      setLoading(false);
    }
  }, []);

  useEffect(() => { void load(); }, [load]);

  const tours = useMemo(() => ['All tours', ...Array.from(new Set(participants.map((person) => person.tourTitle))).sort()], [participants]);
  const visible = useMemo(() => {
    const needle = query.trim().toLowerCase();
    return participants.filter((person) => {
      if (tourFilter !== 'All tours' && person.tourTitle !== tourFilter) return false;
      return !needle || [person.name, person.bookingRef, person.tourTitle, person.mobile, person.email, person.roomLabel, person.seatLabel]
        .join(' ')
        .toLowerCase()
        .includes(needle);
    });
  }, [participants, query, tourFilter]);
  const active = activeId ? participants.find((person) => person.id === activeId) ?? null : null;
  const checkedCount = participants.filter((person) => person.arrivalStatus === 'Present').length;
  const verifiedCount = participants.filter((person) => person.paymentStatus === 'Verified').length;

  async function setArrival(person: Participant) {
    const next = person.arrivalStatus === 'Present' ? 'Pending' : 'Present';
    setBusy(person.id);
    setError('');
    try {
      await apiFetch('/admin/participants', {
        method: 'PATCH',
        body: JSON.stringify({ participantId: person.id, arrivalStatus: next }),
        forceLive: true,
      });
      setNotice(`${person.name}: ${next === 'Present' ? t('Checked in') : t('Awaiting arrival')}.`);
      await load();
    } catch (cause) {
      setError(getErrorMessage(cause));
    } finally {
      setBusy('');
    }
  }

  async function cancelBooking() {
    if (!active || cancelReason.trim().length < 5 || busy) return;
    setBusy(active.bookingId);
    setError('');
    try {
      await apiFetch(`/admin/bookings/${active.bookingId}/cancel`, {
        method: 'POST',
        body: JSON.stringify({ reason: cancelReason.trim() }),
        idempotencyKey: crypto.randomUUID(),
        forceLive: true,
      });
      setNotice(t(`Booking #${active.bookingRef} cancelled successfully.`));
      setConfirmCancel(false);
      setCancelReason('');
      await load();
    } catch (cause) {
      setError(getErrorMessage(cause));
    } finally {
      setBusy('');
    }
  }

  function exportCsv() {
    const headers = ['Name', 'Booking Ref', 'Type', 'Tour', 'Departure', 'Room', 'Seat', 'Mobile', 'Email', 'Payment', 'Arrival'];
    const rows = visible.map((person) => [
      person.name, person.bookingRef, person.passengerType, person.tourTitle, dateLabel(person.departureDate),
      person.roomLabel, person.seatLabel, person.mobile, person.email, person.paymentStatus, person.arrivalStatus,
    ]);
    const csv = [headers, ...rows].map((row) => row.map((field) => `"${String(field).replaceAll('"', '""')}"`).join(',')).join('\n');
    const url = URL.createObjectURL(new Blob([csv], { type: 'text/csv;charset=utf-8;' }));
    const link = document.createElement('a');
    link.href = url;
    link.download = 'tour-ostad-participants.csv';
    link.click();
    URL.revokeObjectURL(url);
  }

  return (
    <AdminShell
      eyebrow="Company traveller directory"
      title="Participants & manifests"
      subtitle="Participant, booking, payment, and arrival records currently stored in MongoDB. Sensitive fields not stored in the database are not fabricated."
      heroAction={<button type="button" className="admin-hero-cta" onClick={exportCsv} disabled={!visible.length}>{t('↓ Export CSV manifest')}</button>}
    >
      <div className="admin-kpi-grid">
        <div className="admin-kpi-card"><div className="admin-kpi-top"><span>{t('Total participants')}</span><span className="admin-kpi-icon tone-teal">♧</span></div><strong>{localizeDigits(participants.length)}</strong><small>{t('Most recent 500 records')}</small></div>
        <div className="admin-kpi-card"><div className="admin-kpi-top"><span>{t('Checked in')}</span><span className="admin-kpi-icon tone-mint">✓</span></div><strong>{localizeDigits(checkedCount)}</strong><small>{localizeDigits(participants.length - checkedCount)} {t('Awaiting')}</small></div>
        <div className="admin-kpi-card"><div className="admin-kpi-top"><span>{t('Verified payments')}</span><span className="admin-kpi-icon tone-sky">✦</span></div><strong>{localizeDigits(verifiedCount)}</strong><small>{t('Latest payment state per booking')}</small></div>
      </div>
      <section className="admin-card">
        <div className="admin-toolbar participant-filters">
          <div className="admin-search-wrap"><span className="admin-search-icon" aria-hidden="true">⌕</span><input value={query} onChange={(event) => setQuery(event.target.value)} placeholder={t('Search name, booking reference, phone, or room…')} aria-label={t('Participants')} /></div>
          <StyledDropdown label="Filter by tour" value={tourFilter} options={tours} onChange={setTourFilter} className="participant-tour-filter" />
          <button type="button" className="soft-button" onClick={() => void load()} disabled={loading}>{t('Refresh')}</button>
        </div>
        {error && <p className="admin-toast is-error" role="alert">{error}</p>}
        {notice && <p className="admin-toast" role="status">{notice}</p>}
        {loading && <p role="status">{t('Loading participants…')}</p>}
        <AdminTable>
          <thead><tr><th>{t('Participant')}</th><th>{t('Booking & tour')}</th><th>{t('Type')}</th><th>{t('Mobile')}</th><th>{t('Check-in')}</th><th>{t('Status')}</th><th>{t('Action')}</th></tr></thead>
          <tbody>{visible.length === 0
            ? <tr><td colSpan={7} style={{ textAlign: 'center', padding: 28 }}>{t('No participant records match your search.')}</td></tr>
            : visible.map((person) => <tr key={person.id}>
                <td><b>{person.name}</b><small>{person.roomLabel || person.seatLabel || '—'}</small></td>
                <td><b>#{person.bookingRef}</b><small>{person.tourTitle} · {dateLabel(person.departureDate)}</small></td>
                <td><span className="admin-badge">{person.passengerType}</span></td>
                <td>{person.mobile}</td>
                <td><span className={`admin-badge ${person.arrivalStatus === 'Present' ? 'is-teal' : 'is-amber'}`}>{person.arrivalStatus === 'Present' ? t('Checked in ✓') : t('Awaiting')}</span></td>
                <td><span className={`admin-badge ${person.bookingStatus === 'Confirmed' ? 'is-confirmed' : person.bookingStatus === 'Cancelled' ? 'is-cancelled' : 'is-pending'}`}>{person.bookingStatus}</span></td>
                <td><button type="button" className="text-link" onClick={() => { setActiveId(person.id); setConfirmCancel(false); setCancelReason(''); }}>{t('View')}</button></td>
              </tr>)}</tbody>
        </AdminTable>
      </section>
      {active && <div className="admin-modal-backdrop" role="presentation" onClick={(event) => { if (event.target === event.currentTarget) setActiveId(null); }}>
        <div className="admin-modal" role="dialog" aria-modal="true" aria-labelledby="live-participant-title">
          <div className="admin-modal-header"><div><span className="admin-hero-badge">#{active.bookingRef} · {active.passengerType}</span><h3 id="live-participant-title">{active.name}</h3><p>{active.tourTitle} · {dateLabel(active.departureDate)}</p></div><button type="button" className="admin-modal-close" onClick={() => setActiveId(null)} aria-label={t('Close')}>×</button></div>
          <div className="admin-modal-body">
            <div className="admin-modal-section is-highlight"><div className="admin-modal-section-title">{t('Booking and travel')}</div><div className="admin-info-grid"><div><span>{t('Destination')}</span><strong>{active.destination}</strong></div><div><span>{t('Travel dates')}</span><strong>{dateLabel(active.departureDate)} – {dateLabel(active.endDate)}</strong></div><div><span>{t('Meeting point')}</span><strong>{active.meetingPoint}</strong></div><div><span>{t('Group size')}</span><strong>{localizeDigits(active.groupSize)}</strong></div><div><span>{t('Room / seat')}</span><strong>{active.roomLabel || '—'} / {active.seatLabel || '—'}</strong></div><div><span>{t('Payment')}</span><strong>{active.paymentStatus}</strong></div><div><span>{t('Arrival status')}</span><strong>{active.arrivalStatus}</strong></div></div></div>
            <div className="admin-modal-section"><div className="admin-modal-section-title">{t('Contact')}</div><div className="admin-info-grid"><div><span>{t('Mobile')}</span><strong><a href={`tel:${active.mobile}`}>{active.mobile}</a></strong></div><div><span>{t('Email')}</span><strong><a href={`mailto:${active.email}`}>{active.email}</a></strong></div>{active.emergencyContact && <div><span>{t('Emergency contact')}</span><strong>{active.emergencyContact.name} · {active.emergencyContact.mobile}</strong></div>}</div></div>
            {confirmCancel && <label className="admin-field"><span>{t('Cancellation reason')}</span><textarea rows={3} value={cancelReason} onChange={(event) => setCancelReason(event.target.value)} maxLength={500} minLength={5} placeholder={t('Enter the reason for cancelling this booking.')} /></label>}
            {error && <p className="admin-toast is-error" role="alert">{error}</p>}
          </div>
          <div className="admin-modal-footer">
            {confirmCancel ? <><button type="button" className="soft-button" disabled={Boolean(busy)} onClick={() => { setConfirmCancel(false); setCancelReason(''); }}>{t('Keep booking')}</button><button type="button" className="red-button" disabled={Boolean(busy) || cancelReason.trim().length < 5} onClick={() => void cancelBooking()}>{busy === active.bookingId ? t('Cancelling…') : t('Confirm cancellation')}</button></>
              : <><button type="button" className="soft-button" onClick={() => setActiveId(null)}>{t('Close')}</button>{active.bookingStatus === 'Confirmed' && <button type="button" className={active.arrivalStatus === 'Present' ? 'soft-button' : 'primary-button'} disabled={busy === active.id} onClick={() => void setArrival(active)}>{busy === active.id ? t('Saving…') : active.arrivalStatus === 'Present' ? t('Undo check-in') : t('Mark checked in')}</button>}{active.bookingStatus === 'Confirmed' && <button type="button" className="red-button" onClick={() => setConfirmCancel(true)}>{t('Cancel booking')}</button>}</>}
          </div>
        </div>
      </div>}
    </AdminShell>
  );
}
