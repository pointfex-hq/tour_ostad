'use client';

import Link from 'next/link';
import { useEffect, useState } from 'react';
import { UserShell } from '@/components/user-shell';
import { useLanguage } from '@/components/language-provider';
import { api } from '@/lib/api-client';
import { USE_MOCK_API } from '@/lib/runtime-mode';
import {
  mapAccountBooking,
  mapAccountPayment,
  mapAccountProfile,
  mapCompletedBookingToHistory,
} from '@/lib/user-account';
import {
  DEFAULT_USER_BOOKINGS,
  DEFAULT_USER_HISTORY,
  DEFAULT_USER_PAYMENTS,
  DEFAULT_USER_PROFILE,
  DEFAULT_USER_SAVED_SLUGS,
  readStore,
  STORE_EVENT,
  USER_STORE_KEYS,
  type UserBookingItem,
  type UserPaymentItem,
  type UserProfile,
  type UserTourHistoryItem,
} from '@/lib/user-store';

export default function UserOverviewPage() {
  const { t, formatNumber, localizeDigits } = useLanguage();
  const [profile, setProfile] = useState<UserProfile>(
    USE_MOCK_API
      ? DEFAULT_USER_PROFILE
      : {
          ...DEFAULT_USER_PROFILE,
          fullName: '',
          email: '',
          mobile: '',
          memberSince: '',
          memberTier: 'Traveller',
        },
  );
  const [bookings, setBookings] = useState<UserBookingItem[]>(
    USE_MOCK_API ? DEFAULT_USER_BOOKINGS : [],
  );
  const [payments, setPayments] = useState<UserPaymentItem[]>(
    USE_MOCK_API ? DEFAULT_USER_PAYMENTS : [],
  );
  const [history, setHistory] =
    useState<UserTourHistoryItem[]>(
      USE_MOCK_API ? DEFAULT_USER_HISTORY : [],
    );
  const [savedSlugs, setSavedSlugs] = useState<string[]>(
    USE_MOCK_API ? DEFAULT_USER_SAVED_SLUGS : [],
  );
  const [loading, setLoading] = useState(true);
  const [loadError, setLoadError] = useState('');

  useEffect(() => {
    if (!USE_MOCK_API) {
      let active = true;
      setProfile((current) => ({
        ...current,
        fullName: '',
        email: '',
        mobile: '',
        memberTier: 'Traveller',
      }));
      setBookings([]);
      setPayments([]);
      setHistory([]);
      setSavedSlugs([]);
      Promise.all([
        api.accountProfile(),
        api.accountBookings(),
        api.accountPayments(),
        api.savedTours(),
      ])
        .then(([account, bookingRecords, paymentRecords, saved]) => {
          if (!active) return;
          setProfile((current) => mapAccountProfile(account, current));
          setBookings(bookingRecords.map(mapAccountBooking));
          setPayments(paymentRecords.map(mapAccountPayment));
          setHistory(
            bookingRecords
              .map(mapCompletedBookingToHistory)
              .filter((trip): trip is UserTourHistoryItem => Boolean(trip)),
          );
          setSavedSlugs(saved);
        })
        .catch((error: unknown) => {
          if (active) setLoadError(getErrorMessage(error, t('Could not load your account summary.')));
        })
        .finally(() => {
          if (active) setLoading(false);
        });
      return () => {
        active = false;
      };
    }

    const sync = () => {
      setProfile(readStore(USER_STORE_KEYS.profile, DEFAULT_USER_PROFILE));
      setBookings(readStore(USER_STORE_KEYS.bookings, DEFAULT_USER_BOOKINGS));
      setPayments(readStore(USER_STORE_KEYS.payments, DEFAULT_USER_PAYMENTS));
      setHistory(readStore(USER_STORE_KEYS.history, DEFAULT_USER_HISTORY));
      setSavedSlugs(
        readStore(USER_STORE_KEYS.saved, DEFAULT_USER_SAVED_SLUGS),
      );
      setLoading(false);
    };
    sync();
    window.addEventListener(STORE_EVENT, sync);
    window.addEventListener('storage', sync);
    return () => {
      window.removeEventListener(STORE_EVENT, sync);
      window.removeEventListener('storage', sync);
    };
  }, [t]);

  const upcomingBookings = bookings.filter(
    (b) =>
      b.status === 'Pending' ||
      b.status === 'Confirmed' ||
      b.status === 'Pending SSLCommerz',
  );
  const nextTrip = upcomingBookings[0] ?? bookings[0];
  const totalSpent = payments
    .filter((p) => p.status === 'Paid')
    .reduce((sum, p) => sum + p.amountBdt, 0);

  // Loyalty progress donut (goal: 5 completed trips for Explorer Platinum)
  const completedCount = history.length;
  const loyaltyPct = Math.min(100, Math.round((completedCount / 5) * 100));
  const ringRadius = 56;
  const ringCircumference = 2 * Math.PI * ringRadius;
  const ringOffset =
    ringCircumference - (loyaltyPct / 100) * ringCircumference;

  const quickCards = [
    {
      href: '/account/tours',
      icon: '✦',
      tone: 'teal',
      badge: t('Live Tour Catalog'),
      title: 'Explore tours',
      desc: 'Browse all live tour packages, photos, itineraries, and book directly.',
    },
    {
      href: '/account/bookings',
      icon: '▤',
      tone: 'mint',
      badge: `${localizeDigits(upcomingBookings.length)} ${t('Upcoming')}`,
      title: 'My bookings',
      desc: 'Track upcoming departures, cottage assignments, and guide contacts.',
    },
    {
      href: '/account/payments',
      icon: '৳',
      tone: 'sky',
      badge: `${localizeDigits(payments.length)} ${t('Paid')}`,
      title: 'Payment history',
      desc: 'Review every SSLCommerz transaction and download official invoices.',
    },
    {
      href: '/account/history',
      icon: '◷',
      tone: 'amber',
      badge: `${localizeDigits(completedCount)} ${t('Completed trips')}`,
      title: 'Tour history',
      desc: 'Relive completed group trips, read highlights, and update your ratings.',
    },
    {
      href: '/account/saved',
      icon: '♥',
      tone: 'coral',
      badge: `${localizeDigits(savedSlugs.length)} ${t('Saved')}`,
      title: 'Saved tours',
      desc: 'Your bookmarked Bangladesh destinations ready for your next break.',
    },
    {
      href: '/account/settings',
      icon: '⚙',
      tone: 'sky',
      badge: t(profile.memberTier),
      title: 'Settings & profile',
      desc: 'Update personal details, emergency contact, dietary notes, and password.',
    },
  ];

  return (
    <UserShell
      eyebrow={`${t('Traveller Dashboard')} · ${t(profile.memberTier)}`}
      title={loading ? t('Loading account…') : `${t('Welcome back,')} ${profile.fullName}`}
      subtitle={t(
        'Your Bangladesh journey with Tour Ostad — upcoming departures, past group memories, SSLCommerz receipts, and saved itineraries.',
      )}
      heroAction={
        <Link href="/account/tours" className="admin-hero-cta">
          {t('Browse all tours →')}
        </Link>
      }
    >
      {loadError && (
        <p className="admin-toast is-error" role="alert">
          {loadError}
        </p>
      )}
      {/* 4 KPI Summary Cards */}
      <div className="admin-kpi-grid">
        <div className="admin-kpi-card">
          <div className="admin-kpi-top">
            <span>{t('Completed trips')}</span>
            <span className="admin-kpi-icon tone-teal">◷</span>
          </div>
          <strong>{localizeDigits(completedCount)}</strong>
          <small>{t('With Tour Ostad groups')}</small>
        </div>

        <div className="admin-kpi-card">
          <div className="admin-kpi-top">
            <span>{t('Upcoming trips')}</span>
            <span className="admin-kpi-icon tone-mint">▤</span>
          </div>
          <strong>{localizeDigits(upcomingBookings.length)}</strong>
          <small>{t('Active departures booked')}</small>
        </div>

        <div className="admin-kpi-card">
          <div className="admin-kpi-top">
            <span>{t('Total spent (SSLCommerz)')}</span>
            <span className="admin-kpi-icon tone-sky">৳</span>
          </div>
          <strong>৳ {formatNumber(totalSpent)}</strong>
          <small>{t('Verified digital receipts')}</small>
        </div>

        <div className="admin-kpi-card">
          <div className="admin-kpi-top">
            <span>{t('Saved tours')}</span>
            <span className="admin-kpi-icon tone-amber">♥</span>
          </div>
          <strong>{localizeDigits(savedSlugs.length)}</strong>
          <small>{t('Wishlist items ready to book')}</small>
        </div>
      </div>

      {/* Row 1: Travel Footprint Donut + Upcoming Trip Boarding Pass */}
      <div className="admin-charts-grid">
        <section className="admin-card">
          <div className="admin-card-head">
            <div>
              <div className="admin-card-eyebrow">{t('Travel footprint')}</div>
              <h2>{t('Your Tour Ostad journey')}</h2>
              <p>
                {t(
                  'Loyalty progress and destinations explored across Bangladesh.',
                )}
              </p>
            </div>
            <span className="admin-badge is-teal">{t(profile.memberTier)}</span>
          </div>

          <div className="admin-donut-layout">
            <div className="admin-donut-wrap">
              <svg viewBox="0 0 148 148" role="img" aria-label={t('Trips taken')}>
                <defs>
                  <linearGradient
                    id="userFootprintGrad"
                    x1="0%"
                    y1="0%"
                    x2="100%"
                    y2="100%"
                  >
                    <stop offset="0%" stopColor="#08b89d" />
                    <stop offset="100%" stopColor="#0ea5e9" />
                  </linearGradient>
                </defs>
                <circle
                  cx="74"
                  cy="74"
                  r={ringRadius}
                  fill="none"
                  stroke="#e7f3f0"
                  strokeWidth="14"
                />
                <circle
                  cx="74"
                  cy="74"
                  r={ringRadius}
                  fill="none"
                  stroke="url(#userFootprintGrad)"
                  strokeWidth="14"
                  strokeLinecap="round"
                  strokeDasharray={ringCircumference}
                  strokeDashoffset={ringOffset}
                  transform="rotate(-90 74 74)"
                />
              </svg>
              <div className="admin-donut-center">
                <strong>
                  {localizeDigits(completedCount)}/{localizeDigits(5)}
                </strong>
                <span>{t('Trips taken')}</span>
              </div>
            </div>

            <div className="admin-metric-bars">
              <div className="admin-bar-row">
                <div className="admin-bar-head">
                  <span>{t('Explorer Gold milestone')}</span>
                  <strong>{localizeDigits(loyaltyPct)}%</strong>
                </div>
                <div className="admin-bar-track">
                  <span
                    className="admin-bar-fill is-teal"
                    style={{ width: `${loyaltyPct}%` }}
                  />
                </div>
              </div>

              {USE_MOCK_API && (
                <div className="admin-bar-row">
                  <div className="admin-bar-head">
                    <span>{t('Hills & Valleys')}</span>
                    <strong>{localizeDigits(80)}%</strong>
                  </div>
                  <div className="admin-bar-track">
                    <span
                      className="admin-bar-fill is-mint"
                      style={{ width: '80%' }}
                    />
                  </div>
                </div>
              )}

              {USE_MOCK_API && (
                <div className="admin-bar-row">
                  <div className="admin-bar-head">
                    <span>{t('Islands & Coast')}</span>
                    <strong>{localizeDigits(65)}%</strong>
                  </div>
                  <div className="admin-bar-track">
                    <span
                      className="admin-bar-fill is-sky"
                      style={{ width: '65%' }}
                    />
                  </div>
                </div>
              )}

              {USE_MOCK_API && (
                <div className="admin-bar-row">
                  <div className="admin-bar-head">
                    <span>{t('Haor & Tea Trails')}</span>
                    <strong>{localizeDigits(90)}%</strong>
                  </div>
                  <div className="admin-bar-track">
                    <span
                      className="admin-bar-fill is-amber"
                      style={{ width: '90%' }}
                    />
                  </div>
                </div>
              )}
            </div>
          </div>
        </section>

        {/* Upcoming Trip Boarding Pass */}
        <section className="admin-card">
          <div className="admin-card-head">
            <div>
              <div className="admin-card-eyebrow">{t('Next departure')}</div>
              <h2>{t('Upcoming trip boarding pass')}</h2>
              <p>
                {t('Your confirmed seat and guide details for the next departure.')}
              </p>
            </div>
            <Link href="/account/bookings" className="admin-row-btn">
              {t('Open bookings →')}
            </Link>
          </div>

          {nextTrip && (
            <div className="user-boarding-card">
              <img src={nextTrip.coverImage} alt={t(nextTrip.tourTitle)} />
              <div>
                <div
                  style={{
                    display: 'flex',
                    alignItems: 'center',
                    gap: 8,
                    flexWrap: 'wrap',
                    marginBottom: 4,
                  }}
                >
                  <span className="admin-badge is-teal">
                    #{nextTrip.reference}
                  </span>
                  <span
                    className={`admin-badge ${
                      nextTrip.status === 'Confirmed'
                        ? 'is-confirmed'
                        : 'is-amber'
                    }`}
                  >
                    {t(nextTrip.status)}
                  </span>
                </div>
                <h3
                  style={{
                    margin: '2px 0',
                    fontFamily: "'Fredoka', sans-serif",
                    fontSize: '1.15rem',
                  }}
                >
                  {t(nextTrip.tourTitle)}
                </h3>
                <div className="user-boarding-meta">
                  <div>
                    <span>{t('Travel dates')}</span>
                    <strong>
                      {localizeDigits(nextTrip.departureDate)} –{' '}
                      {localizeDigits(nextTrip.endDate)}
                    </strong>
                  </div>
                  <div>
                    <span>{t('Meeting point')}</span>
                    <strong>{t(nextTrip.meetingPoint)}</strong>
                  </div>
                  <div>
                    <span>{t('Room / Cottage')}</span>
                    <strong>{nextTrip.roomAssignment}</strong>
                  </div>
                  <div>
                    <span>{t('Lead guide')}</span>
                    <strong>{nextTrip.leadGuide}</strong>
                  </div>
                </div>
              </div>
            </div>
          )}

          {nextTrip && (
            <div style={{ display: 'flex', gap: 10, flexWrap: 'wrap' }}>
              <Link
                href={`/tours/${nextTrip.tourSlug}`}
                className="soft-button"
              >
                {t('View full tour details →')}
              </Link>
              {(nextTrip.status === 'Pending' ||
                nextTrip.status === 'Pending SSLCommerz') && (
                <Link
                  href={
                    USE_MOCK_API
                      ? '/checkout/bkg-2618'
                      : `/checkout/${nextTrip.id}`
                  }
                  className="primary-button"
                >
                  {t('Complete SSLCommerz payment →')}
                </Link>
              )}
            </div>
          )}
          {!nextTrip && !loading && (
            <div className="admin-notif-empty">
              <p>{t('You do not have any upcoming bookings yet.')}</p>
              <Link href="/account/tours" className="primary-button">
                {t('Explore tours →')}
              </Link>
            </div>
          )}
        </section>
      </div>

      {/* Previous Tours with Tour Ostad Snapshot */}
      <section className="admin-card">
        <div className="admin-card-head">
          <div>
            <div className="admin-card-eyebrow">{t('Recent group memories')}</div>
            <h2>{t('Previous tours with Tour Ostad')}</h2>
            <p>
              {t(
                'A snapshot of the trips you have completed with our travel community.',
              )}
            </p>
          </div>
          <Link href="/account/history" className="admin-row-btn">
            {t('Full tour history →')}
          </Link>
        </div>

        <div className="user-tour-grid">
          {history.slice(0, 3).map((trip) => (
            <article className="user-tour-card" key={trip.id}>
              <div className="user-tour-cover">
                <img src={trip.coverImage} alt={t(trip.tourTitle)} />
                <span className="user-tour-tag">
                  {trip.rating > 0
                    ? `★ ${localizeDigits(trip.rating)}/${localizeDigits(5)}`
                    : t('Completed')}
                </span>
              </div>
              <div className="user-tour-body">
                <span className="admin-badge is-teal" style={{ width: 'fit-content' }}>
                  {localizeDigits(trip.departureDate)} ·{' '}
                  {localizeDigits(trip.durationDays)} {t('days')}
                </span>
                <h3>{t(trip.tourTitle)}</h3>
                <p>
                  {trip.review
                    ? `“${trip.review}”`
                    : t('Trip completed with Tour Ostad.')}
                </p>
                <div className="user-tour-price-row">
                  <small style={{ color: 'var(--muted)', fontWeight: 600 }}>
                    {t('Lead guide')}: {trip.leadGuide}
                  </small>
                  <strong>৳ {formatNumber(trip.totalPaidBdt)}</strong>
                </div>
              </div>
            </article>
          ))}
        </div>
        {history.length === 0 && !loading && (
          <div className="admin-notif-empty">
            <p>{t('Completed trips will appear here after your departures.')}</p>
          </div>
        )}
      </section>

      {/* Quick Access Cards Grid */}
      <section className="admin-card">
        <div className="admin-card-head">
          <div>
            <div className="admin-card-eyebrow">{t('Quick access')}</div>
            <h2>{t('Everything in your traveller panel')}</h2>
            <p>
              {t(
                'Switch between exploring live tours, managing receipts, and updating your preferences.',
              )}
            </p>
          </div>
        </div>

        <div
          className="admin-panels-grid"
          style={{ gridTemplateColumns: 'repeat(auto-fit, minmax(240px, 1fr))' }}
        >
          {quickCards.map((card) => (
            <Link
              key={card.href}
              href={card.href}
              className="admin-panel-tile"
            >
              <div className="admin-panel-tile-top">
                <span
                  className={`admin-kpi-icon tone-${card.tone}`}
                  aria-hidden="true"
                >
                  {card.icon}
                </span>
                <span className="admin-badge">{card.badge}</span>
              </div>
              <h3>{t(card.title)}</h3>
              <p>{t(card.desc)}</p>
              <span className="admin-panel-tile-cta">{t('Open panel →')}</span>
            </Link>
          ))}
        </div>
      </section>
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
