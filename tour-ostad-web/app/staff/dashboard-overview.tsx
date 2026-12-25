'use client';

import './dashboard-overview.css';
import Link from 'next/link';
import { useEffect, useMemo, useState } from 'react';
import { tours } from '@/lib/mock-data';
import { travellerManifest } from './manifest/roster';
import { useLanguage } from '@/components/language-provider';
import { apiFetch, type ApiError } from '@/lib/api-client';
import { USE_MOCK_API } from '@/lib/runtime-mode';

type ChecklistTask = {
  id: string;
  label: string;
  category: string;
  done: boolean;
};

type CheckpointStatus = 'upcoming' | 'in_progress' | 'done';

type Checkpoint = {
  id: string;
  tourId: string;
  title: string;
  location: string;
  scheduledTime: string;
  status: CheckpointStatus;
};

const DEFAULT_TASKS: ChecklistTask[] = [
  { id: 'task-1', label: 'Vehicle confirmed', category: 'Transport', done: true },
  { id: 'task-2', label: 'Guesthouse called', category: 'Stay', done: true },
  { id: 'task-3', label: 'Welcome kits packed', category: 'Logistics', done: false },
  { id: 'task-4', label: 'Weather checked', category: 'Safety', done: false },
];

const DEFAULT_CHECKPOINTS: Checkpoint[] = [
  {
    id: 'cp-1',
    tourId: 'pkg-sajek',
    title: 'Meet-up and departure',
    location: 'Dhanmondi, Dhaka',
    scheduledTime: '06:30',
    status: 'done',
  },
  {
    id: 'cp-2',
    tourId: 'pkg-sajek',
    title: 'Lunch stop',
    location: 'Comilla',
    scheduledTime: '13:00',
    status: 'in_progress',
  },
  {
    id: 'cp-3',
    tourId: 'pkg-sajek',
    title: 'Guesthouse check-in',
    location: 'Sajek',
    scheduledTime: '17:30',
    status: 'upcoming',
  },
];

const STATUS_LABELS: Record<CheckpointStatus, string> = {
  done: 'Done',
  in_progress: 'In progress',
  upcoming: 'Upcoming',
};

type AssignedDeparture = {
  id: string;
  tourTitle: string;
  destination: string;
  startDate: string;
  endDate: string;
  meetingPoint: string;
  status: string;
  capacity: number;
  confirmedSeats: number;
  assignmentRole: string;
};

type LiveTask = {
  id: string;
  departureId: string | null;
  title: string;
  status: 'Pending' | 'InProgress' | 'Completed' | 'Blocked';
  priority: string;
  dueAt: string;
};

type LiveParticipant = { arrivalStatus: string };
type LiveCheckpoint = { status: CheckpointStatus };
type CheckpointFeed = { checkpoints: LiveCheckpoint[] };

function liveError(error: unknown) {
  return (error as ApiError)?.error?.message ?? 'Could not load live staff data.';
}

function LiveDashboardOverview() {
  const { t, localizeDigits } = useLanguage();
  const [departures, setDepartures] = useState<AssignedDeparture[]>([]);
  const [tasks, setTasks] = useState<LiveTask[]>([]);
  const [selectedId, setSelectedId] = useState('');
  const [participants, setParticipants] = useState<LiveParticipant[]>([]);
  const [checkpoints, setCheckpoints] = useState<LiveCheckpoint[]>([]);
  const [loading, setLoading] = useState(true);
  const [refreshing, setRefreshing] = useState(false);
  const [refreshVersion, setRefreshVersion] = useState(0);
  const [metricsLoading, setMetricsLoading] = useState(false);
  const [error, setError] = useState('');

  async function loadWorkspace(isRefresh = false) {
    if (isRefresh) setRefreshing(true);
    else setLoading(true);
    setError('');
    try {
      const assigned = await apiFetch<AssignedDeparture[]>('/staff/my-departures');
      setDepartures(assigned);
      setSelectedId((current) =>
        assigned.some((departure) => departure.id === current)
          ? current
          : assigned[0]?.id ?? '',
      );
      setRefreshVersion((current) => current + 1);
    } catch (cause) {
      setError(liveError(cause));
    } finally {
      setLoading(false);
      setRefreshing(false);
    }
  }

  useEffect(() => {
    void loadWorkspace();
  }, []);

  useEffect(() => {
    if (!selectedId) {
      setTasks([]);
      setParticipants([]);
      setCheckpoints([]);
      setMetricsLoading(false);
      return;
    }
    const controller = new AbortController();
    setMetricsLoading(true);
    setTasks([]);
    setParticipants([]);
    setCheckpoints([]);
    Promise.all([
      apiFetch<LiveTask[]>(`/tasks?departureId=${encodeURIComponent(selectedId)}`, {
        signal: controller.signal,
      }),
      apiFetch<LiveParticipant[]>(`/departures/${selectedId}/manifest`, {
        signal: controller.signal,
      }),
      apiFetch<CheckpointFeed>(`/departures/${selectedId}/checkpoints`, {
        signal: controller.signal,
      }),
    ])
      .then(([departureTasks, manifest, feed]) => {
        setTasks(departureTasks);
        setParticipants(manifest);
        setCheckpoints(feed.checkpoints);
      })
      .catch((cause: unknown) => {
        if (!controller.signal.aborted) setError(liveError(cause));
      })
      .finally(() => {
        if (!controller.signal.aborted) setMetricsLoading(false);
      });
    return () => controller.abort();
  }, [selectedId, refreshVersion]);

  const departure = departures.find((item) => item.id === selectedId);
  const departureTasks = tasks;
  const completedTasks = departureTasks.filter((item) => item.status === 'Completed').length;
  const arrived = participants.filter((person) => person.arrivalStatus === 'Present').length;
  const completedCheckpoints = checkpoints.filter((item) => item.status === 'done').length;
  const progress = (complete: number, total: number) =>
    total ? Math.round((complete / total) * 100) : 0;
  const cards = [
    { href: '/staff/checklist', label: 'Departure checklist', value: `${completedTasks}/${departureTasks.length}`, detail: 'Assigned tasks' },
    { href: '/staff/manifest', label: 'Travellers', value: `${arrived}/${participants.length}`, detail: 'Marked present' },
    { href: '/staff/checkpoints', label: 'Journey checkpoints', value: `${completedCheckpoints}/${checkpoints.length}`, detail: 'Completed' },
  ];

  if (loading) {
    return <section className="page-shell staff-page"><p role="status">Loading assigned departures…</p></section>;
  }

  return (
    <section className="page-shell staff-page">
      <div className="staff-top">
        <div className="staff-top-copy">
          <span className="staff-live-badge"><i aria-hidden="true" /> Live staff workspace</span>
          <h1>{departure?.tourTitle ?? t('Staff dashboard')}</h1>
          <p>
            {departure
              ? `${departure.destination} · ${new Date(departure.startDate).toLocaleDateString()} – ${new Date(departure.endDate).toLocaleDateString()} · ${departure.meetingPoint}`
              : t('Your assigned tour departures and field operations appear here.')}
          </p>
        </div>
        <button type="button" className="primary-button" disabled={refreshing} onClick={() => void loadWorkspace(true)}>
          {refreshing ? 'Refreshing…' : 'Refresh live data'}
        </button>
      </div>

      {error && <p role="alert">{error}</p>}
      {!departures.length ? (
        <div className="staff-card">
          <h2>No assigned departures</h2>
          <p>Ask an administrator to assign you to a tour departure before accessing field operations.</p>
        </div>
      ) : (
        <>
          <label className="form-field" style={{ maxWidth: 520 }}>
            <span>Assigned tour departure</span>
            <select value={selectedId} onChange={(event) => setSelectedId(event.target.value)}>
              {departures.map((item) => (
                <option key={item.id} value={item.id}>
                  {item.tourTitle} · {new Date(item.startDate).toLocaleDateString()} · {item.meetingPoint}
                </option>
              ))}
            </select>
          </label>
          {departure && (
            <div className="field-summary">
              <div className="kpi-card kpi-teal"><span className="kpi-label">Assignment role</span><b>{departure.assignmentRole}</b></div>
              <div className="kpi-card kpi-sky"><span className="kpi-label">Departure status</span><b>{departure.status}</b></div>
              <div className="kpi-card kpi-mint"><span className="kpi-label">Confirmed seats</span><b>{localizeDigits(departure.confirmedSeats)} / {localizeDigits(departure.capacity)}</b></div>
            </div>
          )}
          <div className="field-summary">
            {metricsLoading ? <p role="status">Syncing departure activity…</p> : cards.map((card, index) => (
              <Link className={`kpi-card ${['kpi-teal', 'kpi-sky', 'kpi-mint', 'kpi-amber'][index]}`} href={card.href} key={card.href}>
                <span className="kpi-label">{t(card.label)}</span>
                <b>{localizeDigits(card.value)}</b>
                <small>{t(card.detail)}</small>
              </Link>
            ))}
          </div>
          {!metricsLoading && (
            <div className="staff-card">
              <h2>Departure readiness</h2>
              <p>Tasks {progress(completedTasks, departureTasks.length)}% · Guest arrival {progress(arrived, participants.length)}% · Route {progress(completedCheckpoints, checkpoints.length)}%</p>
              <p>{departureTasks.filter((task) => task.status !== 'Completed').length} tasks remaining · {participants.length - arrived} travellers awaiting check-in · {checkpoints.length - completedCheckpoints} checkpoints not complete</p>
            </div>
          )}
        </>
      )}
    </section>
  );
}

export function StaffDashboardOverview() {
  return USE_MOCK_API ? <DemoDashboardOverview /> : <LiveDashboardOverview />;
}

function DemoDashboardOverview() {
  const { t, localizeDigits } = useLanguage();
  const tour = tours[0];
  const trip = tour.departures[0];

  const [staffName, setStaffName] = useState('Rafi');
  const [dutyStatus, setDutyStatus] = useState('On duty');
  const [tasks, setTasks] = useState<ChecklistTask[]>(DEFAULT_TASKS);
  const [checkedIds, setCheckedIds] = useState<string[]>(['trv-1']);
  const [checkpoints, setCheckpoints] =
    useState<Checkpoint[]>(DEFAULT_CHECKPOINTS);
  const [unreadNotices, setUnreadNotices] = useState(4);

  useEffect(() => {
    // Load staff profile & duty status
    const legacyName = localStorage.getItem('staff-name');
    try {
      const savedSettings = localStorage.getItem('tour-ostad-staff-settings-v1');
      if (savedSettings) {
        const parsed = JSON.parse(savedSettings) as {
          displayName?: string;
          dutyStatus?: string;
        };
        if (parsed.displayName) setStaffName(parsed.displayName);
        else if (legacyName) setStaffName(legacyName);
        if (parsed.dutyStatus) setDutyStatus(parsed.dutyStatus);
      } else if (legacyName) {
        setStaffName(legacyName);
      }
    } catch {
      if (legacyName) setStaffName(legacyName);
    }

    // Load live checklist items
    try {
      const savedTasks = localStorage.getItem('checklist-items-' + trip.id);
      if (savedTasks) {
        const parsed = JSON.parse(savedTasks) as ChecklistTask[];
        if (Array.isArray(parsed)) setTasks(parsed);
      }
    } catch {
      // keep default
    }

    // Load live checked-in travellers
    try {
      const savedChecked = localStorage.getItem(
        'staff-manifest-checked-' + trip.id,
      );
      if (savedChecked) {
        const parsed = JSON.parse(savedChecked) as string[];
        if (Array.isArray(parsed)) setCheckedIds(parsed);
      }
    } catch {
      // keep default
    }

    // Load live tour checkpoints
    try {
      const savedCps = localStorage.getItem('tour-ostad-checkpoints');
      if (savedCps) {
        const parsed = JSON.parse(savedCps) as Checkpoint[];
        if (Array.isArray(parsed)) {
          const activeTourCps = parsed.filter((c) => c.tourId === tour.id);
          if (activeTourCps.length > 0) setCheckpoints(activeTourCps);
        }
      }
    } catch {
      // keep default
    }

    // Load unread notifications count
    try {
      const savedNotice = localStorage.getItem('staff-notifications-state-v1');
      if (savedNotice) {
        const parsed = JSON.parse(savedNotice) as {
          readIds?: string[];
          dismissedIds?: string[];
        };
        const allIds = [
          'notif-checklist',
          'notif-care-note',
          'notif-convoy',
          'notif-checkpoints',
          'notif-schedule',
        ];
        const readSet = new Set(parsed.readIds ?? []);
        const dismissedSet = new Set(parsed.dismissedIds ?? []);
        const activeUnread = allIds.filter(
          (id) => !dismissedSet.has(id) && !readSet.has(id),
        ).length;
        setUnreadNotices(activeUnread);
      }
    } catch {
      // keep default
    }
  }, [tour.id, trip.id]);

  // Derived metrics
  const totalTasks = tasks.length;
  const doneTasks = tasks.filter((item) => item.done).length;
  const checklistPct = totalTasks
    ? Math.round((doneTasks / totalTasks) * 100)
    : 0;

  const totalTravellers = travellerManifest.length;
  const checkedCount = travellerManifest.filter((item) =>
    checkedIds.includes(item.id),
  ).length;
  const awaitingCount = totalTravellers - checkedCount;
  const checkInPct = totalTravellers
    ? Math.round((checkedCount / totalTravellers) * 100)
    : 0;
  const adultCount = travellerManifest.filter(
    (item) => item.passengerType === 'Adult',
  ).length;
  const childCount = travellerManifest.filter(
    (item) => item.passengerType === 'Child',
  ).length;
  const careNoteCount = travellerManifest.filter(
    (item) =>
      item.medicalNotes !== 'None reported' ||
      item.dietaryNotes !== 'No restrictions',
  ).length;

  const totalCps = checkpoints.length;
  const doneCps = checkpoints.filter((c) => c.status === 'done').length;
  const routePct = totalCps ? Math.round((doneCps / totalCps) * 100) : 0;

  const bookedSeats = Math.max(trip.capacity - trip.seatsLeft, totalTravellers);
  const openSeats = Math.max(trip.capacity - bookedSeats, 0);
  const seatOccupancyPct = trip.capacity
    ? Math.round((bookedSeats / trip.capacity) * 100)
    : 0;

  const overallScore = Math.round((checklistPct + checkInPct + routePct) / 3);

  // Donut chart geometry
  const ringRadius = 56;
  const ringCircumference = 2 * Math.PI * ringRadius;
  const ringOffset =
    ringCircumference - (overallScore / 100) * ringCircumference;

  // Category breakdown for bar chart
  const categoryStats = useMemo(() => {
    const map = new Map<string, { category: string; done: number; pending: number }>();
    for (const item of tasks) {
      const cat = item.category || 'Other';
      const entry = map.get(cat) ?? { category: cat, done: 0, pending: 0 };
      if (item.done) entry.done += 1;
      else entry.pending += 1;
      map.set(cat, entry);
    }
    return Array.from(map.values());
  }, [tasks]);

  const maxCatTotal = Math.max(
    1,
    ...categoryStats.map((c) => c.done + c.pending),
  );

  // Segmented seat bar widths
  const checkedSeatPct = trip.capacity
    ? (checkedCount / trip.capacity) * 100
    : 0;
  const awaitingSeatPct = trip.capacity
    ? (Math.max(bookedSeats - checkedCount, 0) / trip.capacity) * 100
    : 0;
  const openSeatPct = Math.max(0, 100 - checkedSeatPct - awaitingSeatPct);

  const workspacePanels = [
    {
      href: '/staff/checklist',
      icon: '✓',
      tone: 'teal',
      title: 'Departure checklist',
      desc: 'Manage pre-departure tasks, categories, and readiness status.',
      badge: `${localizeDigits(doneTasks)}/${localizeDigits(totalTasks)} ${t('tasks')}`,
    },
    {
      href: '/staff/manifest',
      icon: '♧',
      tone: 'mint',
      title: 'Travellers',
      desc: 'Review guest registration details, care notes, and check-ins.',
      badge: `${localizeDigits(checkedCount)}/${localizeDigits(totalTravellers)} ${t('guests')}`,
    },
    {
      href: '/staff/itinerary',
      icon: '◷',
      tone: 'sky',
      title: 'Tour itinerary',
      desc: 'Day-by-day schedule, convoy slots, and inclusions brief.',
      badge: `${localizeDigits(tour.durationDays)} ${t('days')}`,
    },
    {
      href: '/staff/checkpoints',
      icon: '◇',
      tone: 'amber',
      title: 'Checkpoint management',
      desc: 'Update live journey stops, timings, and completion status.',
      badge: `${localizeDigits(doneCps)}/${localizeDigits(totalCps)} ${t('stops')}`,
    },
    {
      href: '/staff/incidents',
      icon: '!',
      tone: 'coral',
      title: 'Incident reports',
      desc: 'Log urgent field delays, safety alerts, or guest notes.',
      badge: t('Priority dispatch'),
    },
    {
      href: '/staff/notifications',
      icon: '◌',
      tone: 'teal',
      title: 'Notifications',
      desc: 'Review live departure alerts, care reminders, and office updates.',
      badge:
        unreadNotices > 0
          ? `${localizeDigits(unreadNotices)} ${t('unread')}`
          : t('All caught up'),
    },
    {
      href: '/staff/profile',
      icon: '⚙',
      tone: 'sky',
      title: 'Profile & settings',
      desc: 'Update your staff profile, duty status, and device preferences.',
      badge: t(dutyStatus),
    },
  ];

  return (
    <section className="staff-shell staff-overview-page">
      {/* Emerald Executive Hero Banner */}
      <div className="staff-top overview-hero">
        <div className="staff-top-copy">
          <span className="staff-live-badge">
            <i aria-hidden="true" /> {t(dutyStatus)} · {t('Active departure')} ·{' '}
            {localizeDigits(trip.date)}
          </span>
          <h1>
            {t('Welcome,')} {staffName}
          </h1>
          <p>
            {t(tour.title)} · {t('Meet at')} {t(trip.meetingPoint)}
          </p>
        </div>
        <Link href="/staff/manifest" className="primary-button staff-hero-cta">
          {t('Check in travellers →')}
        </Link>
      </div>

      {/* 4 Live KPI Summary Cards */}
      <div className="field-summary overview-kpis">
        <div className="kpi-card kpi-teal">
          <div className="kpi-head">
            <span className="kpi-label">{t('Departure readiness')}</span>
            <span className="kpi-icon" aria-hidden="true">
              ✓
            </span>
          </div>
          <b>{localizeDigits(checklistPct)}%</b>
          <small>
            {localizeDigits(doneTasks)}/{localizeDigits(totalTasks)}{' '}
            {t('tasks complete')}
          </small>
        </div>

        <div className="kpi-card kpi-mint">
          <div className="kpi-head">
            <span className="kpi-label">{t('Travellers checked in')}</span>
            <span className="kpi-icon" aria-hidden="true">
              ♧
            </span>
          </div>
          <b>
            {localizeDigits(checkedCount)}/{localizeDigits(totalTravellers)}
          </b>
          <small>
            {localizeDigits(checkInPct)}% {t('arrived at meet-up')}
          </small>
        </div>

        <div className="kpi-card kpi-sky">
          <div className="kpi-head">
            <span className="kpi-label">{t('Route checkpoints')}</span>
            <span className="kpi-icon" aria-hidden="true">
              ◇
            </span>
          </div>
          <b>
            {localizeDigits(doneCps)}/{localizeDigits(totalCps)}
          </b>
          <small>
            {localizeDigits(routePct)}% {t('journey covered')}
          </small>
        </div>

        <div className="kpi-card kpi-amber">
          <div className="kpi-head">
            <span className="kpi-label">{t('Seat utilization')}</span>
            <span className="kpi-icon" aria-hidden="true">
              ✦
            </span>
          </div>
          <b>{localizeDigits(seatOccupancyPct)}%</b>
          <small>
            {localizeDigits(bookedSeats)} {t('booked')} ·{' '}
            {localizeDigits(openSeats)} {t('seats open')}
          </small>
        </div>
      </div>

      {/* Row 1: Primary SVG Charts Grid */}
      <div className="overview-charts-grid">
        {/* Chart 1: Overall Readiness Donut Ring */}
        <article className="overview-chart-card">
          <div className="overview-card-head">
            <div>
              <div className="staff-eyebrow">{t('Operations analytics')}</div>
              <h2>{t('Overall tour readiness')}</h2>
              <p>
                {t(
                  'Live composite score across checklist, check-in, and route milestones.',
                )}
              </p>
            </div>
            <Link href="/staff/checklist" className="overview-head-link">
              {t('Open checklist →')}
            </Link>
          </div>

          <div className="donut-layout">
            <div className="donut-chart-wrap" aria-label={t('Readiness score')}>
              <svg viewBox="0 0 144 144" className="donut-svg" role="img">
                <defs>
                  <linearGradient
                    id="readinessRingGrad"
                    x1="0%"
                    y1="0%"
                    x2="100%"
                    y2="100%"
                  >
                    <stop offset="0%" stopColor="#08b89d" />
                    <stop offset="100%" stopColor="#0f8ec4" />
                  </linearGradient>
                </defs>
                <circle
                  cx="72"
                  cy="72"
                  r={ringRadius}
                  fill="none"
                  stroke="#e7f3f0"
                  strokeWidth="14"
                />
                <circle
                  cx="72"
                  cy="72"
                  r={ringRadius}
                  fill="none"
                  stroke="url(#readinessRingGrad)"
                  strokeWidth="14"
                  strokeLinecap="round"
                  strokeDasharray={ringCircumference}
                  strokeDashoffset={ringOffset}
                  transform="rotate(-90 72 72)"
                />
              </svg>
              <div className="donut-center">
                <strong>{localizeDigits(overallScore)}%</strong>
                <span>{t('Readiness score')}</span>
              </div>
            </div>

            <div className="donut-metrics-list">
              <div className="metric-bar-row">
                <div className="metric-bar-head">
                  <span>{t('Pre-departure checklist')}</span>
                  <strong>{localizeDigits(checklistPct)}%</strong>
                </div>
                <div className="metric-bar-track">
                  <span
                    className="metric-bar-fill is-teal"
                    style={{ width: `${checklistPct}%` }}
                  />
                </div>
              </div>

              <div className="metric-bar-row">
                <div className="metric-bar-head">
                  <span>{t('Traveller check-in')}</span>
                  <strong>{localizeDigits(checkInPct)}%</strong>
                </div>
                <div className="metric-bar-track">
                  <span
                    className="metric-bar-fill is-mint"
                    style={{ width: `${checkInPct}%` }}
                  />
                </div>
              </div>

              <div className="metric-bar-row">
                <div className="metric-bar-head">
                  <span>{t('Route milestones')}</span>
                  <strong>{localizeDigits(routePct)}%</strong>
                </div>
                <div className="metric-bar-track">
                  <span
                    className="metric-bar-fill is-sky"
                    style={{ width: `${routePct}%` }}
                  />
                </div>
              </div>
            </div>
          </div>
        </article>

        {/* Chart 2: Category Readiness Grouped Bar Chart */}
        <article className="overview-chart-card">
          <div className="overview-card-head">
            <div>
              <div className="staff-eyebrow">{t('Task breakdown')}</div>
              <h2>{t('Checklist by category')}</h2>
              <p>
                {t('Completed vs. pending tasks across each operational area.')}
              </p>
            </div>
            <div className="chart-legend">
              <span className="legend-item">
                <i className="is-teal" /> {t('Completed')}
              </span>
              <span className="legend-item">
                <i className="is-amber" /> {t('Pending')}
              </span>
            </div>
          </div>

          <div className="category-bars-chart">
            {categoryStats.map((cat) => {
              const total = cat.done + cat.pending;
              const doneW = (cat.done / maxCatTotal) * 100;
              const pendingW = (cat.pending / maxCatTotal) * 100;
              return (
                <div className="cat-bar-row" key={cat.category}>
                  <div className="cat-bar-label">
                    <strong>{t(cat.category)}</strong>
                    <span>
                      {localizeDigits(cat.done)}/{localizeDigits(total)}
                    </span>
                  </div>
                  <div className="cat-bar-track" aria-hidden="true">
                    {cat.done > 0 && (
                      <span
                        className="cat-bar-seg is-teal"
                        style={{ width: `${doneW}%` }}
                      />
                    )}
                    {cat.pending > 0 && (
                      <span
                        className="cat-bar-seg is-amber"
                        style={{ width: `${pendingW}%` }}
                      />
                    )}
                  </div>
                </div>
              );
            })}
          </div>
        </article>
      </div>

      {/* Row 2: Seat Occupancy & Read-only Route Milestone Track */}
      <div className="overview-charts-grid">
        {/* Card 3: Seat Occupancy & Group Mix */}
        <article className="overview-chart-card">
          <div className="overview-card-head">
            <div>
              <div className="staff-eyebrow">{t('Roster & capacity')}</div>
              <h2>{t('Seat occupancy & group mix')}</h2>
              <p>{t('Real-time boarding breakdown for this departure.')}</p>
            </div>
            <Link href="/staff/manifest" className="overview-head-link">
              {t('View travellers →')}
            </Link>
          </div>

          <div className="occupancy-bar-wrap">
            <div className="occupancy-segmented-bar" aria-hidden="true">
              <span
                className="occ-seg is-teal"
                style={{ width: `${checkedSeatPct}%` }}
              />
              <span
                className="occ-seg is-sky"
                style={{ width: `${awaitingSeatPct}%` }}
              />
              <span
                className="occ-seg is-muted"
                style={{ width: `${openSeatPct}%` }}
              />
            </div>

            <div className="occupancy-legend">
              <span>
                <i className="is-teal" /> {t('Checked in')}:{' '}
                <b>{localizeDigits(checkedCount)}</b>
              </span>
              <span>
                <i className="is-sky" /> {t('Awaiting')}:{' '}
                <b>{localizeDigits(awaitingCount)}</b>
              </span>
              <span>
                <i className="is-muted" /> {t('Open seats')}:{' '}
                <b>{localizeDigits(openSeats)}</b>
              </span>
            </div>
          </div>

          <div className="group-mix-tiles">
            <div className="mix-tile">
              <span>{t('Adults')}</span>
              <strong>{localizeDigits(adultCount)}</strong>
            </div>
            <div className="mix-tile">
              <span>{t('Children')}</span>
              <strong>{localizeDigits(childCount)}</strong>
            </div>
            <div className="mix-tile is-amber">
              <span>{t('Care notes')}</span>
              <strong>{localizeDigits(careNoteCount)}</strong>
            </div>
          </div>
        </article>

        {/* Card 4: Read-Only Graphical Journey Milestone Track */}
        <article className="overview-chart-card">
          <div className="overview-card-head">
            <div>
              <div className="staff-eyebrow">{t('Live journey track')}</div>
              <h2>{t('Route progress overview')}</h2>
              <p>{t('Read-only snapshot of today’s active journey stops.')}</p>
            </div>
            <Link href="/staff/checkpoints" className="overview-head-link">
              {t('Manage checkpoints →')}
            </Link>
          </div>

          <div className="route-track-list">
            {checkpoints.map((cp) => (
              <div className={`route-track-node is-${cp.status}`} key={cp.id}>
                <span className="route-node-dot" aria-hidden="true">
                  {cp.status === 'done'
                    ? '✓'
                    : cp.status === 'in_progress'
                      ? '●'
                      : '○'}
                </span>
                <div className="route-node-copy">
                  <strong>{t(cp.title)}</strong>
                  <small>
                    ↗ {t(cp.location)} · ◷ {localizeDigits(t(cp.scheduledTime))}
                  </small>
                </div>
                <span className={`route-node-pill is-${cp.status}`}>
                  {t(STATUS_LABELS[cp.status])}
                </span>
              </div>
            ))}
          </div>
        </article>
      </div>

      {/* Dedicated Staff Panels Directory Card System */}
      <section className="overview-panels-section">
        <div className="overview-panels-head">
          <div>
            <div className="staff-eyebrow">{t('Staff workspaces')}</div>
            <h2>{t('Quick access to dedicated panels')}</h2>
            <p>
              {t(
                'Each workflow lives in its own focused panel to keep your dashboard clean.',
              )}
            </p>
          </div>
        </div>

        <div className="overview-panels-grid">
          {workspacePanels.map((panel) => (
            <Link
              key={panel.href}
              href={panel.href}
              className="overview-panel-card"
            >
              <div className="overview-panel-top">
                <span
                  className={`overview-panel-icon tone-${panel.tone}`}
                  aria-hidden="true"
                >
                  {panel.icon}
                </span>
                <span className="overview-panel-badge">{panel.badge}</span>
              </div>
              <h3>{t(panel.title)}</h3>
              <p>{t(panel.desc)}</p>
              <span className="overview-panel-link">{t('Open panel →')}</span>
            </Link>
          ))}
        </div>
      </section>
    </section>
  );
}
