'use client';

import { useEffect, useMemo, useState } from 'react';
import { AdminShell, AdminTable } from '@/components/admin-shell';
import { StyledDropdown } from '@/components/styled-dropdown';
import { useLanguage } from '@/components/language-provider';
import { USE_MOCK_API } from '@/lib/runtime-mode';
import { LiveAdminParticipants } from '@/components/live-admin-participants';
import {
  DEFAULT_PARTICIPANTS,
  DEFAULT_BOOKINGS,
  pushAdminNotification,
  readStore,
  STORE_KEYS,
  writeStore,
  type AdminParticipantRecord,
} from '@/lib/admin-store';

export default function AdminParticipantsPage() {
  return USE_MOCK_API ? <DemoAdminParticipantsPage /> : <LiveAdminParticipants />;
}

function DemoAdminParticipantsPage() {
  const { t, localizeDigits } = useLanguage();
  const [participants, setParticipants] =
    useState<AdminParticipantRecord[]>(DEFAULT_PARTICIPANTS);
  const [query, setQuery] = useState('');
  const [tourFilter, setTourFilter] = useState('All tours');
  const [activeId, setActiveId] = useState<string | null>(null);
  const [toast, setToast] = useState('');
  const [confirmCancel, setConfirmCancel] = useState(false);
  const [cancelReason, setCancelReason] = useState('');

  useEffect(() => {
    setParticipants(readStore(STORE_KEYS.participants, DEFAULT_PARTICIPANTS));
  }, []);

  const tourNames = useMemo(
    () => [
      'All tours',
      ...Array.from(new Set(participants.map((p) => p.tourTitle))).sort(
        (a, b) => a.localeCompare(b),
      ),
    ],
    [participants],
  );

  const visible = useMemo(() => {
    const needle = query.trim().toLowerCase();
    return participants.filter((p) => {
      if (tourFilter !== 'All tours' && p.tourTitle !== tourFilter)
        return false;
      if (!needle) return true;
      return [
        p.name,
        p.bookingRef,
        p.tourTitle,
        p.mobile,
        p.email,
        p.roomAssignment,
      ]
        .join(' ')
        .toLowerCase()
        .includes(needle);
    });
  }, [participants, query, tourFilter]);

  function toggleCheckIn(id: string) {
    const next = participants.map((p) =>
      p.id === id ? { ...p, checkedIn: !p.checkedIn } : p,
    );
    setParticipants(next);
    writeStore(STORE_KEYS.participants, next);
    const person = next.find((p) => p.id === id);
    if (person) {
      setToast(
        `${person.name} marked as ${person.checkedIn ? 'Checked in' : 'Awaiting arrival'}.`,
      );
    }
  }

  function cancelParticipantBooking() {
    if (!activeParticipant || cancelReason.trim().length < 5) return;
    const next: AdminParticipantRecord[] = participants.map((participant) =>
      participant.id === activeParticipant.id
        ? {
            ...participant,
            bookingStatus: 'Cancelled' as const,
            checkedIn: false,
            paymentStatus: 'Refunded' as const,
          }
        : participant,
    );
    setParticipants(next);
    writeStore(STORE_KEYS.participants, next);

    const storedBookings = readStore(STORE_KEYS.bookings, DEFAULT_BOOKINGS);
    const bookingUpdated = storedBookings.map((booking) =>
      booking.reference === activeParticipant.bookingRef
        ? { ...booking, status: 'Cancelled' as const }
        : booking,
    );
    writeStore(STORE_KEYS.bookings, bookingUpdated);

    pushAdminNotification({
      category: 'Payments',
      severity: 'urgent',
      icon: '×',
      title: `Booking #${activeParticipant.bookingRef} cancelled`,
      body: `${activeParticipant.name} — ${activeParticipant.tourTitle}. Reason: ${cancelReason.trim()}`,
      actor: 'Admin Participants',
      actionLabel: 'Open booking →',
      actionHref: '/admin/bookings',
    });
    setToast(`Booking #${activeParticipant.bookingRef} cancelled successfully.`);
    setConfirmCancel(false);
    setCancelReason('');
  }

  function exportManifestCsv() {
    const headers = [
      'Name',
      'Booking Ref',
      'Type',
      'Tour',
      'Departure',
      'Room',
      'Mobile',
      'Email',
      'Blood Group',
      'Status',
      'Checked In',
    ];
    const rows = visible.map((p) => [
      p.name,
      p.bookingRef,
      p.passengerType,
      p.tourTitle,
      p.departureDate,
      p.roomAssignment,
      p.mobile,
      p.email,
      p.bloodGroup,
      p.bookingStatus,
      p.checkedIn ? 'Yes' : 'No',
    ]);
    const csv = [headers, ...rows]
      .map((line) =>
        line.map((cell) => `"${String(cell).replace(/"/g, '""')}"`).join(','),
      )
      .join('\n');
    const blob = new Blob([csv], { type: 'text/csv;charset=utf-8;' });
    const url = URL.createObjectURL(blob);
    const link = document.createElement('a');
    link.href = url;
    link.download = 'tour-ostad-participants.csv';
    link.click();
    URL.revokeObjectURL(url);
    setToast(`Exported ${visible.length} participant records to CSV.`);
  }

  const activeIndex = activeId
    ? visible.findIndex((p) => p.id === activeId)
    : -1;
  const activeParticipant = activeId
    ? participants.find((p) => p.id === activeId) ?? null
    : null;
  const hasFilters = Boolean(query.trim()) || tourFilter !== 'All tours';

  function clearFilters() {
    setQuery('');
    setTourFilter('All tours');
  }

  useEffect(() => {
    if (!activeParticipant) return;
    setConfirmCancel(false);
    setCancelReason('');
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
  }, [activeParticipant]);

  const checkedCount = participants.filter((p) => p.checkedIn).length;
  const verifiedCount = participants.filter(
    (p) => p.paymentStatus === 'Verified via SSLCommerz',
  ).length;
  const careNotesCount = participants.filter(
    (p) =>
      p.medicalNotes !== 'None reported' ||
      p.dietaryNotes !== 'No restrictions',
  ).length;

  return (
    <AdminShell
      eyebrow="Company Traveller Directory"
      title="Participants & manifests"
      subtitle="Inspect complete traveller registration details, emergency contacts, medical/dietary care notes, and check-in status."
      heroAction={
        <button
          type="button"
          className="admin-hero-cta"
          onClick={exportManifestCsv}
        >
          {t('↓ Export CSV manifest')}
        </button>
      }
    >
      <div className="admin-kpi-grid">
        <div className="admin-kpi-card">
          <div className="admin-kpi-top">
            <span>{t('Total participants')}</span>
            <span className="admin-kpi-icon tone-teal">♧</span>
          </div>
          <strong>{localizeDigits(participants.length)}</strong>
          <small>{t('Active departures')}</small>
        </div>
        <div className="admin-kpi-card">
          <div className="admin-kpi-top">
            <span>{t('Checked in')}</span>
            <span className="admin-kpi-icon tone-mint">✓</span>
          </div>
          <strong>{localizeDigits(checkedCount)}</strong>
          <small>
            {localizeDigits(participants.length - checkedCount)} {t('Awaiting')}
          </small>
        </div>
        <div className="admin-kpi-card">
          <div className="admin-kpi-top">
            <span>{t('SSLCommerz verified')}</span>
            <span className="admin-kpi-icon tone-sky">✦</span>
          </div>
          <strong>{localizeDigits(verifiedCount)}</strong>
          <small>{t('Cleared for boarding')}</small>
        </div>
        <div className="admin-kpi-card">
          <div className="admin-kpi-top">
            <span>{t('Care notes flagged')}</span>
            <span className="admin-kpi-icon tone-amber">!</span>
          </div>
          <strong>{localizeDigits(careNotesCount)}</strong>
          <small>{t('Dietary or medical reminders')}</small>
        </div>
      </div>

      <section className="admin-card">
        <div className="admin-toolbar participant-filters">
          <div className="admin-search-wrap">
            <span className="admin-search-icon" aria-hidden="true">
              ⌕
            </span>
            <input
              value={query}
              onChange={(e) => setQuery(e.target.value)}
              placeholder={t(
                'Search by name, booking ref, phone, or cottage...',
              )}
              aria-label={t('Participants')}
            />
          </div>
          <StyledDropdown
            label="Filter by tour"
            value={tourFilter}
            options={tourNames}
            onChange={setTourFilter}
            className="participant-tour-filter"
          />
        </div>

        <div className="participant-filter-summary" aria-live="polite">
          <span>
            {t('Matching participants')}: {localizeDigits(visible.length)}
          </span>
          {hasFilters && (
            <button type="button" className="soft-button" onClick={clearFilters}>
              {t('Clear filters')}
            </button>
          )}
        </div>

        {toast && (
          <p className="admin-toast" role="status">
            ✓ {toast}
          </p>
        )}

        <AdminTable>
          <thead>
            <tr>
              <th>{t('Participant')}</th>
              <th>{t('Booking & Tour')}</th>
              <th>{t('Type')}</th>
              <th>{t('Mobile')}</th>
              <th>{t('Check-in')}</th>
              <th>{t('Status')}</th>
              <th>{t('Action')}</th>
            </tr>
          </thead>
          <tbody>
            {visible.length === 0 ? (
              <tr>
                <td colSpan={7} style={{ textAlign: 'center', padding: 28 }}>
                  {t('No travellers match your current search or filter.')}
                </td>
              </tr>
            ) : (
              visible.map((p) => {
                const hasCare =
                  p.medicalNotes !== 'None reported' ||
                  p.dietaryNotes !== 'No restrictions';
                return (
                  <tr key={p.id}>
                    <td>
                      <b>{p.name}</b>
                      <small>
                        {p.roomAssignment}
                        {hasCare ? ` · ✦ ${t('Care note')}` : ''}
                      </small>
                    </td>
                    <td>
                      <b>#{p.bookingRef}</b>
                      <small>
                        {t(p.tourTitle)} · {localizeDigits(p.departureDate)}
                      </small>
                    </td>
                    <td>
                      <span className="admin-badge">{t(p.passengerType)}</span>
                    </td>
                    <td>
                      {localizeDigits(p.mobile)}
                      <small>{localizeDigits(p.nidMasked)}</small>
                    </td>
                    <td>
                      <span
                        className={`admin-badge ${p.checkedIn ? 'is-teal' : 'is-amber'}`}
                      >
                        {p.checkedIn ? t('Checked in ✓') : t('Awaiting')}
                      </span>
                    </td>
                    <td>
                      <span
                        className={`admin-badge ${
                          p.bookingStatus === 'Confirmed'
                            ? 'is-confirmed'
                            : p.bookingStatus === 'Cancelled'
                              ? 'is-cancelled'
                              : 'is-pending'
                        }`}
                      >
                        {t(p.bookingStatus)}
                      </span>
                    </td>
                    <td>
                      <button
                        type="button"
                        className="text-link"
                        onClick={() => setActiveId(p.id)}
                      >
                        {t('View')}
                      </button>
                    </td>
                  </tr>
                );
              })
            )}
          </tbody>
        </AdminTable>
      </section>

      {/* Participant Full Profile Modal Popup */}
      {activeParticipant && (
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
            aria-labelledby="participant-modal-title"
          >
            <div className="admin-modal-header">
              <div>
                <span className="admin-hero-badge">
                  <i aria-hidden="true" /> #{activeParticipant.bookingRef} ·{' '}
                  {t(activeParticipant.passengerType)} ·{' '}
                  {activeParticipant.checkedIn
                    ? t('Checked in')
                    : t('Awaiting arrival')}
                </span>
                <h3 id="participant-modal-title">{activeParticipant.name}</h3>
                <p>
                  {t('Registered')}{' '}
                  {localizeDigits(activeParticipant.registeredAt)} ·{' '}
                  {t(activeParticipant.tourTitle)}
                </p>
              </div>
              <button
                type="button"
                className="admin-modal-close"
                aria-label={t('Close')}
                onClick={() => setActiveId(null)}
              >
                ×
              </button>
            </div>

            <div className="admin-modal-body">
              <div className="admin-modal-section is-highlight">
                <div className="admin-modal-section-title">
                  {t('Assigned tour & booking')}
                </div>
                <div className="admin-info-grid">
                  <div>
                    <span>{t('Tour package')}</span>
                    <strong>{t(activeParticipant.tourTitle)}</strong>
                  </div>
                  <div>
                    <span>{t('Travel dates')}</span>
                    <strong>
                      {localizeDigits(activeParticipant.departureDate)} –{' '}
                      {localizeDigits(activeParticipant.endDate)}
                    </strong>
                  </div>
                  <div>
                    <span>{t('Meeting point')}</span>
                    <strong>{t(activeParticipant.meetingPoint)}</strong>
                  </div>
                  <div>
                    <span>{t('Group / Party')}</span>
                    <strong>{t(activeParticipant.groupSummary)}</strong>
                  </div>
                  <div>
                    <span>{t('Room assignment')}</span>
                    <strong>{activeParticipant.roomAssignment}</strong>
                  </div>
                  <div>
                    <span>{t('Payment status')}</span>
                    <strong>✓ {t(activeParticipant.paymentStatus)}</strong>
                  </div>
                </div>
              </div>

              <div className="admin-modal-section">
                <div className="admin-modal-section-title">
                  {t('Registration & contact details')}
                </div>
                <div className="admin-info-grid">
                  <div>
                    <span>{t('Full name')}</span>
                    <strong>{activeParticipant.name}</strong>
                  </div>
                  <div>
                    <span>{t('Mobile number')}</span>
                    <strong>
                      <a
                        href={`tel:${activeParticipant.mobile.replace(/\s+/g, '')}`}
                      >
                        {localizeDigits(activeParticipant.mobile)}
                      </a>
                    </strong>
                  </div>
                  <div>
                    <span>{t('Email address')}</span>
                    <strong>
                      <a href={`mailto:${activeParticipant.email}`}>
                        {activeParticipant.email}
                      </a>
                    </strong>
                  </div>
                  <div>
                    <span>{t('ID verification')}</span>
                    <strong>{localizeDigits(activeParticipant.nidMasked)}</strong>
                  </div>
                  <div>
                    <span>{t('Blood group')}</span>
                    <strong>{activeParticipant.bloodGroup}</strong>
                  </div>
                  <div>
                    <span>{t('Emergency contact')}</span>
                    <strong>
                      {activeParticipant.emergencyContact.name} (
                      {t(activeParticipant.emergencyContact.relation)}) ·{' '}
                      {localizeDigits(activeParticipant.emergencyContact.phone)}
                    </strong>
                  </div>
                </div>
              </div>

              <div className="admin-modal-section is-amber">
                <div className="admin-modal-section-title">
                  {t('Dietary, medical & special requests')}
                </div>
                <div className="admin-info-grid">
                  <div>
                    <span>{t('Dietary preference')}</span>
                    <strong>{t(activeParticipant.dietaryNotes)}</strong>
                  </div>
                  <div>
                    <span>{t('Medical notes')}</span>
                    <strong>{t(activeParticipant.medicalNotes)}</strong>
                  </div>
                  <div style={{ gridColumn: '1 / -1' }}>
                    <span>{t('Special request')}</span>
                    <strong>{t(activeParticipant.specialRequest)}</strong>
                  </div>
                </div>
              </div>
            </div>

            <div className="admin-modal-footer">
              <div style={{ display: 'flex', gap: 8, alignItems: 'center', flexWrap: 'wrap' }}>
                {confirmCancel ? (
                  <>
                    <label className="admin-field" style={{ minWidth: 220 }}>
                      <span>Cancellation reason</span>
                      <input
                        value={cancelReason}
                        onChange={(event) => setCancelReason(event.target.value)}
                        placeholder="Enter at least 5 characters"
                        autoFocus
                      />
                    </label>
                    <button
                      type="button"
                      className="soft-button"
                      onClick={() => {
                        setConfirmCancel(false);
                        setCancelReason('');
                      }}
                    >
                      Keep booking
                    </button>
                    <button
                      type="button"
                      className="red-button"
                      disabled={cancelReason.trim().length < 5}
                      onClick={cancelParticipantBooking}
                    >
                      Confirm cancellation
                    </button>
                  </>
                ) : (
                  activeParticipant.bookingStatus !== 'Cancelled' && (
                    <button
                      type="button"
                      className="red-button"
                      onClick={() => setConfirmCancel(true)}
                    >
                      Cancel booking
                    </button>
                  )
                )}
                {visible.length > 1 && activeIndex >= 0 && (
                  <>
                    <button
                      type="button"
                      className="soft-button"
                      onClick={() => {
                        const prev =
                          (activeIndex - 1 + visible.length) % visible.length;
                        setActiveId(visible[prev].id);
                      }}
                    >
                      {t('← Prev')}
                    </button>
                    <button
                      type="button"
                      className="soft-button"
                      onClick={() => {
                        const next = (activeIndex + 1) % visible.length;
                        setActiveId(visible[next].id);
                      }}
                    >
                      {t('Next →')}
                    </button>
                  </>
                )}
              </div>

              <button
                type="button"
                className={
                  activeParticipant.checkedIn ? 'soft-button' : 'primary-button'
                }
                onClick={() => toggleCheckIn(activeParticipant.id)}
              >
                {activeParticipant.checkedIn
                  ? t('Checked in ✓ (Undo)')
                  : t('Mark checked in')}
              </button>
            </div>
          </div>
        </div>
      )}
    </AdminShell>
  );
}
