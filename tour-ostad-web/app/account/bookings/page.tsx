'use client';

import Link from 'next/link';
import { useEffect, useState } from 'react';
import { UserShell } from '@/components/user-shell';
import { useLanguage } from '@/components/language-provider';
import { api } from '@/lib/api-client';
import { USE_MOCK_API } from '@/lib/runtime-mode';
import { mapAccountBooking } from '@/lib/user-account';
import {
  DEFAULT_USER_BOOKINGS,
  readStore,
  USER_STORE_KEYS,
  writeStore,
  type UserBookingItem,
} from '@/lib/user-store';
import { pushAdminNotification } from '@/lib/admin-store';

export default function UserBookingsPage() {
  const { t, formatNumber, localizeDigits } = useLanguage();
  const [bookings, setBookings] = useState<UserBookingItem[]>(
    USE_MOCK_API ? DEFAULT_USER_BOOKINGS : [],
  );
  const [activeId, setActiveId] = useState<string | null>(null);
  const [toast, setToast] = useState('');
  const [loading, setLoading] = useState(true);
  const [loadError, setLoadError] = useState('');

  useEffect(() => {
    if (USE_MOCK_API) {
      setBookings(readStore(USER_STORE_KEYS.bookings, DEFAULT_USER_BOOKINGS));
      setLoading(false);
      return;
    }
    let active = true;
    api.accountBookings()
      .then((records) => {
        if (active) setBookings(records.map(mapAccountBooking));
      })
      .catch((error: unknown) => {
        if (active) setLoadError(getErrorMessage(error, t('Could not load your bookings.')));
      })
      .finally(() => {
        if (active) setLoading(false);
      });
    return () => {
      active = false;
    };
  }, [t]);

  function requestCancellation(id: string) {
    if (!USE_MOCK_API) {
      setToast(t('To request a cancellation, contact Tour Ostad support.'));
      return;
    }
    const target = bookings.find((b) => b.id === id);
    const next: UserBookingItem[] = bookings.map((b) =>
      b.id === id ? { ...b, status: 'Cancelled' } : b,
    );
    setBookings(next);
    writeStore(USER_STORE_KEYS.bookings, next);
    setToast(
      t(
        'Cancellation requested — our support team will process your SSLCommerz refund.',
      ),
    );
    if (target) {
      pushAdminNotification({
        category: 'Payments',
        severity: 'warning',
        icon: '!',
        title: `Cancellation requested by traveller — #${target.reference}`,
        body: `Traveller requested cancellation & SSLCommerz refund for ${target.tourTitle} (${target.departureDate}, ৳ ${target.totalBdt.toLocaleString()}).`,
        actor: 'User Panel',
        actionLabel: 'Review booking →',
        actionHref: '/admin/bookings',
      });
    }
  }

  const activeBooking = activeId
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

  return (
    <UserShell
      eyebrow={t('Reservations & Boarding')}
      title={t('My bookings')}
      subtitle={t(
        'Track your active departures, check SSLCommerz confirmation status, and inspect your cottage and guide details.',
      )}
      heroAction={
        <Link href="/account/tours" className="admin-hero-cta">
          + {t('Book another trip')}
        </Link>
      }
    >
      {toast && (
        <p className="admin-toast" role="status">
          ✓ {toast}
        </p>
      )}
      {loadError && (
        <p className="admin-toast is-error" role="alert">
          {loadError}
        </p>
      )}

      <div style={{ display: 'grid', gap: 16 }}>
        {loading ? (
          <section className="admin-card" aria-live="polite">{t('Loading bookings…')}</section>
        ) : bookings.length === 0 ? (
          <section className="admin-card">
            <div className="admin-notif-empty">
              <h3>{t('No bookings yet.')}</h3>
              <p>{t('Your confirmed and pending bookings will appear here.')}</p>
              <Link href="/account/tours" className="primary-button">{t('Explore tours →')}</Link>
            </div>
          </section>
        ) : bookings.map((booking) => (
          <article className="admin-card" key={booking.id}>
            <div className="user-boarding-card" style={{ border: 0, padding: 0, background: 'transparent' }}>
              <img src={booking.coverImage} alt={t(booking.tourTitle)} />
              <div>
                <div
                  style={{
                    display: 'flex',
                    alignItems: 'center',
                    justifyContent: 'space-between',
                    gap: 10,
                    flexWrap: 'wrap',
                  }}
                >
                  <div style={{ display: 'flex', gap: 8, flexWrap: 'wrap' }}>
                    <span className="admin-badge is-teal">
                      #{booking.reference}
                    </span>
                    <span
                      className={`admin-badge ${
                        booking.status === 'Confirmed'
                          ? 'is-confirmed'
                          : booking.status === 'Cancelled'
                            ? 'is-cancelled'
                            : 'is-amber'
                      }`}
                    >
                      {t(booking.status)}
                    </span>
                  </div>
                  <strong
                    style={{
                      fontFamily: "'Fredoka', sans-serif",
                      fontSize: 22,
                      color: 'var(--admin-deep)',
                    }}
                  >
                    ৳ {formatNumber(booking.totalBdt)}
                  </strong>
                </div>

                <h2
                  style={{
                    margin: '6px 0 2px',
                    fontFamily: "'Fredoka', sans-serif",
                    fontSize: '1.3rem',
                  }}
                >
                  {t(booking.tourTitle)}
                </h2>

                <div className="user-boarding-meta">
                  <div>
                    <span>{t('Travel dates')}</span>
                    <strong>
                      {localizeDigits(booking.departureDate)} –{' '}
                      {localizeDigits(booking.endDate)}
                    </strong>
                  </div>
                  <div>
                    <span>{t('Meeting point')}</span>
                    <strong>{t(booking.meetingPoint)}</strong>
                  </div>
                  <div>
                    <span>{t('Room / Cottage')}</span>
                    <strong>{booking.roomAssignment}</strong>
                  </div>
                  <div>
                    <span>{t('Lead guide')}</span>
                    <strong>
                      {booking.leadGuide} · {localizeDigits(booking.guidePhone)}
                    </strong>
                  </div>
                </div>

                <div
                  style={{
                    display: 'flex',
                    gap: 10,
                    flexWrap: 'wrap',
                    marginTop: 14,
                  }}
                >
                  <button
                    type="button"
                    className="primary-button"
                    onClick={() => setActiveId(booking.id)}
                  >
                    {t('Boarding pass')}
                  </button>
                  {(booking.status === 'Pending SSLCommerz' || booking.status === 'Pending') && booking.paymentStatus !== 'Verified' && (
                    <Link
                      href={`/checkout/${booking.id}`}
                      className="soft-button"
                    >
                      {t('Pay via SSLCommerz')}
                    </Link>
                  )}
                  <Link
                    href={`/tours/${booking.tourSlug}`}
                    className="soft-button"
                  >
                    {t('View full tour details →')}
                  </Link>
                </div>
              </div>
            </div>
          </article>
        ))}
      </div>

      {/* Boarding Pass & Booking Details Modal */}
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
            aria-labelledby="user-booking-modal-title"
          >
            <div className="admin-modal-header">
              <div>
                <span className="admin-hero-badge">
                  <i aria-hidden="true" /> #{activeBooking.reference} ·{' '}
                  {t(activeBooking.status)}
                </span>
                <h3 id="user-booking-modal-title">
                  {t(activeBooking.tourTitle)}
                </h3>
                <p>{t('Booking details & boarding pass')}</p>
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
                    <span>{t('Travel dates')}</span>
                    <strong>
                      {localizeDigits(activeBooking.departureDate)} –{' '}
                      {localizeDigits(activeBooking.endDate)}
                    </strong>
                  </div>
                  <div>
                    <span>{t('Meeting point')}</span>
                    <strong>{t(activeBooking.meetingPoint)}</strong>
                  </div>
                  <div>
                    <span>{t('Room / Cottage')}</span>
                    <strong>{activeBooking.roomAssignment}</strong>
                  </div>
                  <div>
                    <span>{t('Guide contact')}</span>
                    <strong>
                      {activeBooking.leadGuide} ·{' '}
                      {localizeDigits(activeBooking.guidePhone)}
                    </strong>
                  </div>
                </div>
              </div>

              <div className="admin-modal-section">
                <div className="admin-modal-section-title">
                  {t('SSLCommerz payment & settlement')}
                </div>
                <div className="admin-info-grid">
                  <div>
                    <span>{t('Transaction ID')}</span>
                    <strong>{activeBooking.sslTransactionId}</strong>
                  </div>
                  <div>
                    <span>{t('Channel')}</span>
                    <strong>{activeBooking.sslChannel}</strong>
                  </div>
                  <div>
                    <span>{t('Total amount')}</span>
                    <strong>৳ {formatNumber(activeBooking.totalBdt)}</strong>
                  </div>
                  <div>
                    <span>{t('Special request')}</span>
                    <strong>{activeBooking.notes}</strong>
                  </div>
                </div>
              </div>
            </div>

            <div className="admin-modal-footer">
              {activeBooking.status !== 'Cancelled' && USE_MOCK_API ? (
                <button
                  type="button"
                  className="admin-row-btn is-danger"
                  onClick={() => requestCancellation(activeBooking.id)}
                >
                  {t('Request cancellation')}
                </button>
              ) : activeBooking.status !== 'Cancelled' ? (
                <Link
                  href="/contact?topic=Booking%20support"
                  className="admin-row-btn"
                >
                  {t('Contact support')}
                </Link>
              ) : (
                <span className="admin-badge is-cancelled">
                  {t('Cancelled')}
                </span>
              )}
              <button
                type="button"
                className="primary-button"
                onClick={() => setActiveId(null)}
              >
                {t('Close')}
              </button>
            </div>
          </div>
        </div>
      )}
    </UserShell>
  );
}

function getErrorMessage(error: unknown, fallback: string): string {
  if (error instanceof Error) return error.message;
  if (
    typeof error === 'object' &&
    error !== null &&
    'error' in error &&
    typeof error.error === 'object' &&
    error.error !== null &&
    'message' in error.error &&
    typeof error.error.message === 'string'
  ) {
    return error.error.message;
  }
  return fallback;
}
