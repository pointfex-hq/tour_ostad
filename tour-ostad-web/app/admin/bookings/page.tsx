'use client';

import { useEffect, useMemo, useState } from 'react';
import { AdminShell, AdminTable } from '@/components/admin-shell';
import { useLanguage } from '@/components/language-provider';
import { USE_MOCK_API } from '@/lib/runtime-mode';
import { LiveAdminBookings } from '@/components/live-admin-bookings';
import {
  DEFAULT_BOOKINGS,
  pushAdminNotification,
  readStore,
  STORE_KEYS,
  writeStore,
  type AdminBookingRecord,
  type AdminBookingStatus,
} from '@/lib/admin-store';

type StatusTab = 'All' | 'Queue' | 'Confirmed' | 'Cancelled';

function statusBadgeClass(status: AdminBookingStatus) {
  if (status === 'Confirmed' || status === 'Completed') return 'is-confirmed';
  if (status === 'Review Queue' || status === 'Pending SSLCommerz')
    return 'is-amber';
  return 'is-cancelled';
}

export default function AdminBookingsPage() {
  return USE_MOCK_API ? <DemoAdminBookingsPage /> : <LiveAdminBookings />;
}

function DemoAdminBookingsPage() {
  const { t, formatNumber, localizeDigits } = useLanguage();
  const [bookings, setBookings] =
    useState<AdminBookingRecord[]>(DEFAULT_BOOKINGS);
  const [query, setQuery] = useState('');
  const [tab, setTab] = useState<StatusTab>('All');
  const [activeId, setActiveId] = useState<string | null>(null);
  const [toast, setToast] = useState('');

  useEffect(() => {
    setBookings(readStore(STORE_KEYS.bookings, DEFAULT_BOOKINGS));
  }, []);

  function updateStatus(id: string, nextStatus: AdminBookingStatus) {
    const next = bookings.map((item) =>
      item.id === id
        ? {
            ...item,
            status: nextStatus,
            sslChannel:
              nextStatus === 'Confirmed' &&
              item.sslChannel.startsWith('Awaiting')
                ? 'Verified via SSLCommerz IPN'
                : item.sslChannel,
          }
        : item,
    );
    setBookings(next);
    writeStore(STORE_KEYS.bookings, next);
    const target = next.find((b) => b.id === id);
    if (target) {
      setToast(`Booking #${target.reference} marked as ${nextStatus}.`);
      pushAdminNotification({
        category: 'Payments',
        severity:
          nextStatus === 'Confirmed'
            ? 'success'
            : nextStatus === 'Cancelled'
              ? 'urgent'
              : 'warning',
        icon: '৳',
        title: `Booking #${target.reference} updated to ${nextStatus}`,
        body: `${target.customerName} (${target.tourTitle}, ৳ ${target.totalBdt.toLocaleString()}) — SSLCommerz TXN ${target.sslTransactionId}.`,
        actor: 'Admin Bookings',
        actionLabel: 'Open booking →',
        actionHref: '/admin/bookings',
      });
    }
  }

  const queueCount = bookings.filter(
    (b) => b.status === 'Review Queue' || b.status === 'Pending SSLCommerz',
  ).length;
  const confirmedCount = bookings.filter(
    (b) => b.status === 'Confirmed' || b.status === 'Completed',
  ).length;
  const confirmedRevenue = bookings
    .filter((b) => b.status === 'Confirmed' || b.status === 'Completed')
    .reduce((sum, b) => sum + b.totalBdt, 0);
  const cancelledCount = bookings.filter(
    (b) => b.status === 'Cancelled',
  ).length;

  const visible = useMemo(() => {
    const needle = query.trim().toLowerCase();
    return bookings.filter((item) => {
      if (
        tab === 'Queue' &&
        item.status !== 'Review Queue' &&
        item.status !== 'Pending SSLCommerz'
      ) {
        return false;
      }
      if (
        tab === 'Confirmed' &&
        item.status !== 'Confirmed' &&
        item.status !== 'Completed'
      ) {
        return false;
      }
      if (tab === 'Cancelled' && item.status !== 'Cancelled') return false;
      if (!needle) return true;
      return [
        item.reference,
        item.customerName,
        item.tourTitle,
        item.sslTransactionId,
        item.mobile,
        item.status,
      ]
        .join(' ')
        .toLowerCase()
        .includes(needle);
    });
  }, [bookings, query, tab]);

  const activeIndex = activeId
    ? visible.findIndex((b) => b.id === activeId)
    : -1;
  const activeBooking =
    activeId
      ? bookings.find((b) => b.id === activeId) ?? null
      : null;

  useEffect(() => {
    if (!activeBooking) return;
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
  }, [activeBooking]);

  function openPaymentQueue() {
    setTab('Queue');
    setQuery('');
    const firstQueued = bookings.find(
      (b) => b.status === 'Review Queue' || b.status === 'Pending SSLCommerz',
    );
    if (firstQueued) {
      setActiveId(firstQueued.id);
      setToast(
        `Opened SSLCommerz payment review queue (${queueCount} item${queueCount === 1 ? '' : 's'} pending).`,
      );
    } else {
      setToast('Payment review queue is completely clear — all bookings verified!');
    }
  }

  return (
    <AdminShell
      eyebrow="Bookings & SSLCommerz Settlement"
      title="Bookings queue"
      subtitle="Verify SSLCommerz transactions, inspect full customer booking popups, and manage seat confirmations."
      heroAction={
        <button
          type="button"
          className="admin-hero-cta"
          onClick={openPaymentQueue}
        >
          {t('Review payment queue')} ({localizeDigits(queueCount)})
        </button>
      }
    >
      {/* KPI Strip */}
      <div className="admin-kpi-grid">
        <div className="admin-kpi-card">
          <div className="admin-kpi-top">
            <span>{t('Total bookings')}</span>
            <span className="admin-kpi-icon tone-teal">▤</span>
          </div>
          <strong>{localizeDigits(bookings.length)}</strong>
          <small>{t('Active departure reservations')}</small>
        </div>
        <div className="admin-kpi-card">
          <div className="admin-kpi-top">
            <span>{t('Confirmed revenue')}</span>
            <span className="admin-kpi-icon tone-mint">৳</span>
          </div>
          <strong>৳ {formatNumber(confirmedRevenue)}</strong>
          <small>
            {localizeDigits(confirmedCount)} {t('SSLCommerz verified')}
          </small>
        </div>
        <div className="admin-kpi-card">
          <div className="admin-kpi-top">
            <span>{t('Payment review queue')}</span>
            <span className="admin-kpi-icon tone-amber">◷</span>
          </div>
          <strong>{localizeDigits(queueCount)}</strong>
          <small>{t('Requires verification or approval')}</small>
        </div>
        <div className="admin-kpi-card">
          <div className="admin-kpi-top">
            <span>{t('Cancelled / Refund')}</span>
            <span className="admin-kpi-icon tone-coral">×</span>
          </div>
          <strong>{localizeDigits(cancelledCount)}</strong>
          <small>{t('Released back to seat pool')}</small>
        </div>
      </div>

      {/* Main Bookings Card */}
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
                'Search reference, customer, tour, or SSLCommerz ID...',
              )}
              aria-label={t('Bookings')}
            />
          </div>

          <div
            className="admin-filter-tabs"
            role="group"
            aria-label={t('Bookings')}
          >
            {(
              [
                ['All', `${t('All')} (${localizeDigits(bookings.length)})`],
                [
                  'Queue',
                  `${t('Payment queue')} (${localizeDigits(queueCount)})`,
                ],
                [
                  'Confirmed',
                  `${t('Confirmed')} (${localizeDigits(confirmedCount)})`,
                ],
                [
                  'Cancelled',
                  `${t('Cancelled')} (${localizeDigits(cancelledCount)})`,
                ],
              ] as const
            ).map(([key, label]) => (
              <button
                key={key}
                type="button"
                className={`admin-tab-btn${tab === key ? ' is-active' : ''}`}
                onClick={() => setTab(key)}
              >
                {label}
              </button>
            ))}
            <button
              type="button"
              className="primary-button"
              style={{ minHeight: 38, padding: '8px 14px', fontSize: 13 }}
              onClick={openPaymentQueue}
            >
              {t('Review payment queue')}
            </button>
          </div>
        </div>

        {toast && (
          <p className="admin-toast" role="status">
            ✓ {toast}
          </p>
        )}

        <AdminTable>
          <thead>
            <tr>
              <th>{t('Reference')}</th>
              <th>{t('Customer')}</th>
              <th>{t('Tour & Departure')}</th>
              <th>{t('Travellers')}</th>
              <th>{t('SSLCommerz Total')}</th>
              <th>{t('Status')}</th>
              <th>{t('Action')}</th>
            </tr>
          </thead>
          <tbody>
            {visible.length === 0 ? (
              <tr>
                <td colSpan={7} style={{ textAlign: 'center', padding: 28 }}>
                  {t('No matching tours. Try another destination or trip style.')}
                </td>
              </tr>
            ) : (
              visible.map((row) => (
                <tr key={row.id}>
                  <td>
                    <b>#{row.reference}</b>
                    <small>{localizeDigits(row.bookedAt)}</small>
                  </td>
                  <td>
                    <b>{row.customerName}</b>
                    <small>{localizeDigits(row.mobile)}</small>
                  </td>
                  <td>
                    <b>{t(row.tourTitle)}</b>
                    <small>{localizeDigits(row.departureDate)}</small>
                  </td>
                  <td>
                    {localizeDigits(row.adults)}A
                    {row.children > 0
                      ? ` · ${localizeDigits(row.children)}C`
                      : ''}
                    {row.infants > 0 ? ` · ${localizeDigits(row.infants)}I` : ''}
                  </td>
                  <td>
                    <b>৳ {formatNumber(row.totalBdt)}</b>
                    <small>{row.sslChannel}</small>
                  </td>
                  <td>
                    <span
                      className={`admin-badge ${statusBadgeClass(row.status)}`}
                    >
                      {t(row.status)}
                    </span>
                  </td>
                  <td>
                    <button
                      type="button"
                      className="text-link"
                      onClick={() => setActiveId(row.id)}
                    >
                      {t('Open')}
                    </button>
                  </td>
                </tr>
              ))
            )}
          </tbody>
        </AdminTable>
      </section>

      {/* Booking Details Modal Popup */}
      {activeBooking && (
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
            aria-labelledby="booking-modal-title"
          >
            <div className="admin-modal-header">
              <div>
                <span className="admin-hero-badge">
                  <i aria-hidden="true" /> #{activeBooking.reference} ·{' '}
                  {t(activeBooking.status)}
                </span>
                <h3 id="booking-modal-title">{activeBooking.customerName}</h3>
                <p>
                  {localizeDigits(activeBooking.bookedAt)} ·{' '}
                  {t(activeBooking.tourTitle)}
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
                  {t('SSLCommerz payment & settlement')}
                </div>
                <div className="admin-info-grid">
                  <div>
                    <span>{t('Payment gateway')}</span>
                    <strong>✓ {activeBooking.paymentMethod}</strong>
                  </div>
                  <div>
                    <span>{t('Total amount')}</span>
                    <strong>৳ {formatNumber(activeBooking.totalBdt)}</strong>
                  </div>
                  <div>
                    <span>{t('Transaction ID')}</span>
                    <strong>{activeBooking.sslTransactionId}</strong>
                  </div>
                  <div>
                    <span>{t('Channel / Status')}</span>
                    <strong>{activeBooking.sslChannel}</strong>
                  </div>
                </div>
              </div>

              <div className="admin-modal-section">
                <div className="admin-modal-section-title">
                  {t('Customer & tour assignment')}
                </div>
                <div className="admin-info-grid">
                  <div>
                    <span>{t('Full name')}</span>
                    <strong>{activeBooking.customerName}</strong>
                  </div>
                  <div>
                    <span>{t('Mobile number')}</span>
                    <strong>
                      <a href={`tel:${activeBooking.mobile.replace(/\s+/g, '')}`}>
                        {localizeDigits(activeBooking.mobile)}
                      </a>
                    </strong>
                  </div>
                  <div>
                    <span>{t('Email address')}</span>
                    <strong>
                      <a href={`mailto:${activeBooking.email}`}>
                        {activeBooking.email}
                      </a>
                    </strong>
                  </div>
                  <div>
                    <span>{t('Tour & destination')}</span>
                    <strong>
                      {t(activeBooking.tourTitle)} (
                      {t(activeBooking.destination)})
                    </strong>
                  </div>
                  <div>
                    <span>{t('Departure window')}</span>
                    <strong>
                      {localizeDigits(activeBooking.departureDate)} –{' '}
                      {localizeDigits(activeBooking.endDate)}
                    </strong>
                  </div>
                  <div>
                    <span>{t('Group size & room')}</span>
                    <strong>
                      {localizeDigits(activeBooking.adults)} {t('Adults')}
                      {activeBooking.children
                        ? `, ${localizeDigits(activeBooking.children)} ${t('Child')}`
                        : ''}
                      {' · '}
                      {activeBooking.roomAssignment}
                    </strong>
                  </div>
                </div>
              </div>

              <div className="admin-modal-section is-amber">
                <div className="admin-modal-section-title">
                  {t('Booking notes & operational remarks')}
                </div>
                <p style={{ margin: 0, fontSize: 14, color: 'var(--ink)' }}>
                  {activeBooking.notes || t('None reported')}
                </p>
              </div>
            </div>

            <div className="admin-modal-footer">
              <div style={{ display: 'flex', gap: 8, flexWrap: 'wrap' }}>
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

              <div style={{ display: 'flex', gap: 8, flexWrap: 'wrap' }}>
                {activeBooking.status !== 'Confirmed' && (
                  <button
                    type="button"
                    className="primary-button"
                    onClick={() => updateStatus(activeBooking.id, 'Confirmed')}
                  >
                    {t('✓ Approve & Confirm')}
                  </button>
                )}
                {activeBooking.status !== 'Review Queue' && (
                  <button
                    type="button"
                    className="soft-button"
                    onClick={() =>
                      updateStatus(activeBooking.id, 'Review Queue')
                    }
                  >
                    {t('Flag for review')}
                  </button>
                )}
                {activeBooking.status !== 'Cancelled' && (
                  <button
                    type="button"
                    className="red-button"
                    onClick={() => updateStatus(activeBooking.id, 'Cancelled')}
                  >
                    {t('Cancel booking')}
                  </button>
                )}
              </div>
            </div>
          </div>
        </div>
      )}
    </AdminShell>
  );
}
