'use client';

import './analytics.css';
import Link from 'next/link';
import { useEffect, useState } from 'react';
import { AdminShell } from '@/components/admin-shell';
import { StyledDropdown } from '@/components/styled-dropdown';
import { useLanguage } from '@/components/language-provider';
import {
  DEFAULT_ADMIN_NOTIFICATIONS,
  DEFAULT_ADMIN_TOURS,
  DEFAULT_BOOKINGS,
  DEFAULT_CUSTOM_REQUESTS,
  DEFAULT_HISTORY,
  DEFAULT_PARTICIPANTS,
  DEFAULT_STAFF,
  readStore,
  STORE_EVENT,
  STORE_KEYS,
  type AdminBookingRecord,
  type AdminCustomRequest,
  type AdminNotificationItem,
  type AdminParticipantRecord,
  type AdminStaffMember,
  type AdminTourPackage,
  type TourHistoryRecord,
} from '@/lib/admin-store';
import { USE_MOCK_API } from '@/lib/runtime-mode';
import { LiveAdminDashboard } from '@/components/live-admin-dashboard';

const SERIES_BY_RANGE: Record<
  string,
  Array<{ label: string; bookings: number; revenueK: number }>
> = {
  'Last 3 months': [
    { label: 'Oct', bookings: 28, revenueK: 310 },
    { label: 'Nov', bookings: 42, revenueK: 465 },
    { label: 'Dec', bookings: 54, revenueK: 598 },
  ],
  'Last 6 months': [
    { label: 'Jul', bookings: 19, revenueK: 195 },
    { label: 'Aug', bookings: 24, revenueK: 248 },
    { label: 'Sep', bookings: 31, revenueK: 342 },
    { label: 'Oct', bookings: 28, revenueK: 310 },
    { label: 'Nov', bookings: 42, revenueK: 465 },
    { label: 'Dec', bookings: 54, revenueK: 598 },
  ],
  'Full year': [
    { label: 'Q1', bookings: 68, revenueK: 720 },
    { label: 'Q2', bookings: 82, revenueK: 890 },
    { label: 'Q3', bookings: 74, revenueK: 785 },
    { label: 'Q4', bookings: 124, revenueK: 1373 },
  ],
};

export default function AdminPage() {
  return USE_MOCK_API ? <DemoAdminPage /> : <LiveAdminDashboard />;
}

function DemoAdminPage() {
  const { t, formatNumber, localizeDigits } = useLanguage();
  const [range, setRange] = useState('Last 6 months');
  const profileName = 'Admin';
  const [tours, setTours] = useState<AdminTourPackage[]>(DEFAULT_ADMIN_TOURS);
  const [bookings, setBookings] =
    useState<AdminBookingRecord[]>(DEFAULT_BOOKINGS);
  const [participants, setParticipants] =
    useState<AdminParticipantRecord[]>(DEFAULT_PARTICIPANTS);
  const [requests, setRequests] = useState<AdminCustomRequest[]>(
    DEFAULT_CUSTOM_REQUESTS,
  );
  const [staff, setStaff] = useState<AdminStaffMember[]>(DEFAULT_STAFF);
  const [history, setHistory] = useState<TourHistoryRecord[]>(DEFAULT_HISTORY);
  const [notifications, setNotifications] = useState<AdminNotificationItem[]>(
    DEFAULT_ADMIN_NOTIFICATIONS,
  );

  useEffect(() => {
    const sync = () => {
      setTours(readStore(STORE_KEYS.tours, DEFAULT_ADMIN_TOURS));
      setBookings(readStore(STORE_KEYS.bookings, DEFAULT_BOOKINGS));
      setParticipants(readStore(STORE_KEYS.participants, DEFAULT_PARTICIPANTS));
      setRequests(
        readStore(STORE_KEYS.customRequests, DEFAULT_CUSTOM_REQUESTS),
      );
      setStaff(readStore(STORE_KEYS.staff, DEFAULT_STAFF));
      setHistory(readStore(STORE_KEYS.history, DEFAULT_HISTORY));
      setNotifications(
        readStore(STORE_KEYS.notifications, DEFAULT_ADMIN_NOTIFICATIONS),
      );
    };
    sync();
    window.addEventListener(STORE_EVENT, sync);
    window.addEventListener('storage', sync);
    return () => {
      window.removeEventListener(STORE_EVENT, sync);
      window.removeEventListener('storage', sync);
    };
  }, []);

  const activeRevenue = bookings
    .filter((b) => b.status !== 'Cancelled')
    .reduce((sum, b) => sum + b.totalBdt, 0);
  const historicalRevenue = history.reduce((sum, h) => sum + h.revenueBdt, 0);
  const totalCompanyRevenue = activeRevenue + historicalRevenue;

  const reviewQueueCount = bookings.filter(
    (b) => b.status === 'Review Queue' || b.status === 'Pending SSLCommerz',
  ).length;
  const confirmedBookings = bookings.filter(
    (b) => b.status === 'Confirmed' || b.status === 'Completed',
  ).length;
  const newRequestsCount = requests.filter((r) => r.status === 'New').length;
  const publishedTours = tours.filter((item) => item.status === 'Published');
  const unreadNotifs = notifications.filter(
    (n) => !n.dismissed && !n.read,
  ).length;

  const totalCapacity = publishedTours.reduce((s, item) => s + item.capacity, 0);
  const totalBookedSeats = publishedTours.reduce(
    (s, item) => s + Math.max(0, item.capacity - item.seatsLeft),
    0,
  );
  const occupancyPct = totalCapacity
    ? Math.round((totalBookedSeats / totalCapacity) * 100)
    : 0;

  const checkedInCount = participants.filter((p) => p.checkedIn).length;
  const checkInPct = participants.length
    ? Math.round((checkedInCount / participants.length) * 100)
    : 0;
  const activeStaffCount = staff.filter(
    (s) => s.status === 'Active' || s.status === 'On duty',
  ).length;
  const staffPct = staff.length
    ? Math.round((activeStaffCount / staff.length) * 100)
    : 0;
  const confirmedPct = bookings.length
    ? Math.round((confirmedBookings / bookings.length) * 100)
    : 0;
  const completionPct = history.length
    ? Math.round(
        (history.filter((h) => h.status === 'Completed').length /
          history.length) *
          100,
      )
    : 100;

  const series = SERIES_BY_RANGE[range] ?? SERIES_BY_RANGE['Last 6 months'];
  const maxRev = Math.max(100, ...series.map((s) => s.revenueK));
  const chartW = 520;
  const chartH = 175;
  const padX = 28;
  const padY = 20;
  const coords = series.map((pt, idx) => {
    const x =
      padX + ((chartW - padX * 2) * idx) / Math.max(1, series.length - 1);
    const y = chartH - padY - ((chartH - padY * 2) * pt.revenueK) / maxRev;
    return { x, y, ...pt };
  });
  const linePoints = coords.map((c) => `${c.x},${c.y}`).join(' ');
  const areaPath =
    coords.length > 0
      ? `M ${coords[0].x},${chartH - padY} ` +
        coords.map((c) => `L ${c.x},${c.y}`).join(' ') +
        ` L ${coords[coords.length - 1].x},${chartH - padY} Z`
      : '';

  const ringRadius = 56;
  const ringCircumference = 2 * Math.PI * ringRadius;
  const ringOffset =
    ringCircumference - (occupancyPct / 100) * ringCircumference;

  const quickPanels = [
    {
      href: '/admin/bookings',
      icon: '▤',
      tone: 'teal',
      badge: `${localizeDigits(reviewQueueCount)} ${t('Pending')}`,
      title: 'Bookings & SSLCommerz',
      desc: 'Inspect SSLCommerz transactions, confirm holds, and open full booking popups.',
    },
    {
      href: '/admin/tours',
      icon: '✦',
      tone: 'mint',
      badge: `${localizeDigits(publishedTours.length)} ${t('Published')}`,
      title: 'Tours & departures',
      desc: 'Create packages, upload multi-photo galleries, and build day-by-day itineraries.',
    },
    {
      href: '/admin/checkpoints',
      icon: '◇',
      tone: 'teal',
      badge: t('Live field updates'),
      title: 'Checkpoint monitoring',
      desc: 'Review progress for each departure separately and follow staff updates.',
    },
    {
      href: '/admin/participants',
      icon: '♧',
      tone: 'sky',
      badge: `${localizeDigits(participants.length)} ${t('Travellers')}`,
      title: 'Participants manifest',
      desc: 'Open full traveller profiles, care notes, rooms, and check-in status.',
    },
    {
      href: '/admin/custom-tours',
      icon: '✎',
      tone: 'amber',
      badge: `${localizeDigits(requests.length)} ${t('Custom requests')}`,
      title: 'Custom requests',
      desc: 'Browse all customer trip plans serially without access keys and update stages.',
    },
    {
      href: '/admin/cms',
      icon: '❖',
      tone: 'teal',
      badge: t('Live preview'),
      title: 'Content & CMS',
      desc: 'Edit homepage hero background, 3 floating photos, and all website captions live.',
    },
    {
      href: '/admin/staff',
      icon: '◈',
      tone: 'sky',
      badge: `${localizeDigits(staff.length)} ${t('Staff & guides')}`,
      title: 'Staff & guides',
      desc: 'Create staff accounts, generate passwords & tour codes, and invite via email.',
    },
    {
      href: '/admin/history',
      icon: '◷',
      tone: 'mint',
      badge: `${localizeDigits(history.length)} ${t('Archived departures')}`,
      title: 'Tour history',
      desc: 'Audit completed & archived tour packages, past revenue, ratings, and notes.',
    },
    {
      href: '/admin/settings',
      icon: '⚙',
      tone: 'amber',
      badge: 'SSLCommerz',
      title: 'Settings & profile',
      desc: 'Manage SSLCommerz gateway config, company defaults, and your admin account.',
    },
  ];

  return (
    <AdminShell
      eyebrow="Company Executive Command Center"
      title={`${t('Welcome back,')} ${profileName}`}
      subtitle="Live graphical overview of Tour Ostad revenue, departures, SSLCommerz bookings, staff readiness, and website operations."
      heroAction={
        <Link href="/admin/tours?create=1" className="admin-hero-cta">
          {t('+ Add tour package')}
        </Link>
      }
    >
      {/* 4 Executive KPI Cards */}
      <div className="admin-kpi-grid">
        <div className="admin-kpi-card">
          <div className="admin-kpi-top">
            <span>{t('Total company revenue')}</span>
            <span className="admin-kpi-icon tone-teal" aria-hidden="true">
              ৳
            </span>
          </div>
          <strong>
            ৳ {localizeDigits((totalCompanyRevenue / 1000).toFixed(1))}K
          </strong>
          <small>
            ৳ {formatNumber(activeRevenue)} · ৳ {formatNumber(historicalRevenue)}
          </small>
        </div>

        <div className="admin-kpi-card">
          <div className="admin-kpi-top">
            <span>{t('Active bookings')}</span>
            <span className="admin-kpi-icon tone-mint" aria-hidden="true">
              ▤
            </span>
          </div>
          <strong>{localizeDigits(bookings.length)}</strong>
          <small>
            {localizeDigits(confirmedBookings)} {t('Confirmed')} ·{' '}
            {localizeDigits(reviewQueueCount)} {t('Payment queue')}
          </small>
        </div>

        <div className="admin-kpi-card">
          <div className="admin-kpi-top">
            <span>{t('Published tours')}</span>
            <span className="admin-kpi-icon tone-sky" aria-hidden="true">
              ✦
            </span>
          </div>
          <strong>{localizeDigits(publishedTours.length)}</strong>
          <small>
            {localizeDigits(totalBookedSeats)}/{localizeDigits(totalCapacity)} (
            {localizeDigits(occupancyPct)}%)
          </small>
        </div>

        <div className="admin-kpi-card">
          <div className="admin-kpi-top">
            <span>{t('Custom requests')}</span>
            <span className="admin-kpi-icon tone-amber" aria-hidden="true">
              ✎
            </span>
          </div>
          <strong>{localizeDigits(requests.length)}</strong>
          <small>
            {localizeDigits(newRequestsCount)} {t('New')} ·{' '}
            {localizeDigits(activeStaffCount)} {t('Active')}
          </small>
        </div>
      </div>

      {/* Row 1: Revenue Trend Area Chart + Company Health Donut */}
      <div className="admin-charts-grid">
        <section className="admin-card">
          <div className="admin-card-head">
            <div>
              <div className="admin-card-eyebrow">{t('Revenue analytics')}</div>
              <h2>{t('Revenue & booking trajectory')}</h2>
              <p>
                {t(
                  'SSLCommerz settled volume (in BDT thousands) across periods.',
                )}
              </p>
            </div>
            <div className="admin-dropdown-field admin-range-select">
              <StyledDropdown
                label="Reporting period"
                value={range}
                options={['Last 3 months', 'Last 6 months', 'Full year']}
                onChange={setRange}
              />
            </div>
          </div>

          <div className="admin-chart-svg-wrap">
            <svg
              viewBox={`0 0 ${chartW} ${chartH}`}
              className="admin-area-svg"
              role="img"
              aria-label={t('Revenue & booking trajectory')}
            >
              <defs>
                <linearGradient
                  id="adminRevGrad"
                  x1="0%"
                  y1="0%"
                  x2="0%"
                  y2="100%"
                >
                  <stop offset="0%" stopColor="#08b89d" stopOpacity="0.32" />
                  <stop offset="100%" stopColor="#08b89d" stopOpacity="0.02" />
                </linearGradient>
              </defs>
              {[0.25, 0.5, 0.75, 1].map((frac) => {
                const gy = chartH - padY - (chartH - padY * 2) * frac;
                return (
                  <line
                    key={frac}
                    x1={padX}
                    y1={gy}
                    x2={chartW - padX}
                    y2={gy}
                    stroke="#e7f2ef"
                    strokeDasharray="4 4"
                  />
                );
              })}
              <path d={areaPath} fill="url(#adminRevGrad)" />
              <polyline
                fill="none"
                stroke="#089e87"
                strokeWidth="3.2"
                strokeLinecap="round"
                strokeLinejoin="round"
                points={linePoints}
              />
              {coords.map((pt) => (
                <g key={pt.label}>
                  <circle
                    cx={pt.x}
                    cy={pt.y}
                    r="5.5"
                    fill="#ffffff"
                    stroke="#077364"
                    strokeWidth="3"
                  />
                </g>
              ))}
            </svg>
            <div className="admin-chart-axis">
              {coords.map((pt) => (
                <span key={pt.label}>
                  {pt.label}
                  <small>৳{localizeDigits(pt.revenueK)}K</small>
                </span>
              ))}
            </div>
          </div>
        </section>

        <section className="admin-card">
          <div className="admin-card-head">
            <div>
              <div className="admin-card-eyebrow">{t('Company health')}</div>
              <h2>{t('Fleet & operations index')}</h2>
              <p>
                {t(
                  'Live seat occupancy paired with key operational health bars.',
                )}
              </p>
            </div>
            <Link href="/admin/reports" className="admin-row-btn">
              {t('Full reports →')}
            </Link>
          </div>

          <div className="admin-donut-layout">
            <div className="admin-donut-wrap">
              <svg
                viewBox="0 0 148 148"
                role="img"
                aria-label={t('Seat fill rate')}
              >
                <defs>
                  <linearGradient
                    id="adminOccGrad"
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
                  stroke="url(#adminOccGrad)"
                  strokeWidth="14"
                  strokeLinecap="round"
                  strokeDasharray={ringCircumference}
                  strokeDashoffset={ringOffset}
                  transform="rotate(-90 74 74)"
                />
              </svg>
              <div className="admin-donut-center">
                <strong>{localizeDigits(occupancyPct)}%</strong>
                <span>{t('Seat fill rate')}</span>
              </div>
            </div>

            <div className="admin-metric-bars">
              <div className="admin-bar-row">
                <div className="admin-bar-head">
                  <span>{t('SSLCommerz confirmed bookings')}</span>
                  <strong>{localizeDigits(confirmedPct)}%</strong>
                </div>
                <div className="admin-bar-track">
                  <span
                    className="admin-bar-fill is-teal"
                    style={{ width: `${confirmedPct}%` }}
                  />
                </div>
              </div>

              <div className="admin-bar-row">
                <div className="admin-bar-head">
                  <span>{t('Active field staff coverage')}</span>
                  <strong>{localizeDigits(staffPct)}%</strong>
                </div>
                <div className="admin-bar-track">
                  <span
                    className="admin-bar-fill is-sky"
                    style={{ width: `${staffPct}%` }}
                  />
                </div>
              </div>

              <div className="admin-bar-row">
                <div className="admin-bar-head">
                  <span>{t('Participants checked in')}</span>
                  <strong>{localizeDigits(checkInPct)}%</strong>
                </div>
                <div className="admin-bar-track">
                  <span
                    className="admin-bar-fill is-mint"
                    style={{ width: `${checkInPct}%` }}
                  />
                </div>
              </div>

              <div className="admin-bar-row">
                <div className="admin-bar-head">
                  <span>{t('Past tour completion rate')}</span>
                  <strong>{localizeDigits(completionPct)}%</strong>
                </div>
                <div className="admin-bar-track">
                  <span
                    className="admin-bar-fill is-amber"
                    style={{ width: `${completionPct}%` }}
                  />
                </div>
              </div>
            </div>
          </div>
        </section>
      </div>

      {/* Row 2: Package Occupancy Breakdown + Action Queue */}
      <div className="admin-charts-grid">
        <section className="admin-card">
          <div className="admin-card-head">
            <div>
              <div className="admin-card-eyebrow">{t('Active departures')}</div>
              <h2>{t('Tour package load factor')}</h2>
              <p>{t('Live seat utilization per published tour package.')}</p>
            </div>
            <Link href="/admin/tours" className="admin-row-btn">
              {t('Manage tours →')}
            </Link>
          </div>

          <div className="admin-metric-bars">
            {tours.map((item) => {
              const filled = Math.max(0, item.capacity - item.seatsLeft);
              const pct = item.capacity
                ? Math.round((filled / item.capacity) * 100)
                : 0;
              return (
                <div className="admin-bar-row" key={item.id}>
                  <div className="admin-bar-head">
                    <span>
                      <b>{t(item.title)}</b> ·{' '}
                      {localizeDigits(item.departureDate)}
                    </span>
                    <strong>
                      {localizeDigits(filled)}/{localizeDigits(item.capacity)} (
                      {localizeDigits(pct)}%)
                    </strong>
                  </div>
                  <div className="admin-bar-track">
                    <span
                      className={`admin-bar-fill ${pct >= 75 ? 'is-teal' : pct >= 50 ? 'is-sky' : 'is-amber'}`}
                      style={{ width: `${pct}%` }}
                    />
                  </div>
                </div>
              );
            })}
          </div>
        </section>

        <section className="admin-card">
          <div className="admin-card-head">
            <div>
              <div className="admin-card-eyebrow">{t('Needs attention')}</div>
              <h2>{t('Live operations queue')}</h2>
              <p>
                {t('Jump straight into items requiring admin action today.')}
              </p>
            </div>
          </div>

          <div className="admin-attention-list">
            <Link href="/admin/notifications" className="admin-attention-item">
              <div>
                <strong>{t('Admin notifications center')}</strong>
                <small>
                  {t(
                    'Live alerts from payments, custom requests, tours & staff actions',
                  )}
                </small>
              </div>
              <span
                className={`admin-badge ${unreadNotifs > 0 ? 'is-amber' : 'is-teal'}`}
              >
                {unreadNotifs > 0
                  ? `${localizeDigits(unreadNotifs)} ${t('unread →')}`
                  : t('All read →')}
              </span>
            </Link>

            <Link href="/admin/bookings" className="admin-attention-item">
              <div>
                <strong>{t('SSLCommerz payment review queue')}</strong>
                <small>
                  {localizeDigits(reviewQueueCount)}{' '}
                  {t('Requires verification or approval')}
                </small>
              </div>
              <span className="admin-badge is-amber">
                {localizeDigits(reviewQueueCount)} {t('pending →')}
              </span>
            </Link>

            <Link href="/admin/custom-tours" className="admin-attention-item">
              <div>
                <strong>{t('Custom tour planning requests')}</strong>
                <small>
                  {localizeDigits(newRequestsCount)}{' '}
                  {t('Ready for initial contact')}
                </small>
              </div>
              <span className="admin-badge is-sky">
                {localizeDigits(requests.length)} {t('total →')}
              </span>
            </Link>

            <Link href="/admin/staff" className="admin-attention-item">
              <div>
                <strong>{t('Field guides & staff credentials')}</strong>
                <small>
                  {localizeDigits(activeStaffCount)} {t('Active / On duty')}
                </small>
              </div>
              <span className="admin-badge is-teal">{t('Manage →')}</span>
            </Link>

            <Link href="/admin/cms" className="admin-attention-item">
              <div>
                <strong>{t('Live homepage hero & CMS studio')}</strong>
                <small>
                  {t(
                    'Update hero background, 3 showcase photos, and public captions',
                  )}
                </small>
              </div>
              <span className="admin-badge is-teal">{t('Edit site →')}</span>
            </Link>
          </div>
        </section>
      </div>

      {/* Executive Quick-Access Panel Cards */}
      <section className="admin-card">
        <div className="admin-card-head">
          <div>
            <div className="admin-card-eyebrow">{t('Admin control suite')}</div>
            <h2>{t('All management panels')}</h2>
            <p>
              {t(
                'Full control over tours, bookings, website visuals, staff access, and historical records.',
              )}
            </p>
          </div>
        </div>

        <div className="admin-panels-grid">
          {quickPanels.map((panel) => (
            <Link
              key={panel.href}
              href={panel.href}
              className="admin-panel-tile"
            >
              <div className="admin-panel-tile-top">
                <span
                  className={`admin-kpi-icon tone-${panel.tone}`}
                  aria-hidden="true"
                >
                  {panel.icon}
                </span>
                <span className="admin-badge">{panel.badge}</span>
              </div>
              <h3>{t(panel.title)}</h3>
              <p>{t(panel.desc)}</p>
              <span className="admin-panel-tile-cta">{t('Open panel →')}</span>
            </Link>
          ))}
        </div>
      </section>
    </AdminShell>
  );
}
