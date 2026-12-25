'use client';

import './notifications-view.css';
import { useEffect, useMemo, useState } from 'react';
import Link from 'next/link';
import { tours } from '@/lib/mock-data';
import { travellerManifest } from './manifest/roster';
import { useLanguage } from '@/components/language-provider';
import { apiFetch, type ApiError } from '@/lib/api-client';
import { USE_MOCK_API } from '@/lib/runtime-mode';

type NotificationCategory = 'Tasks' | 'Travellers' | 'Operations';
type NotificationTone = 'amber' | 'teal' | 'sky' | 'coral' | 'mint';

type NotificationItem = {
  id: string;
  category: NotificationCategory;
  tone: NotificationTone;
  icon: string;
  title: string;
  body: string;
  timestamp: string;
  actionLabel: string;
  actionHref: string;
};

type SavedNoticeState = {
  readIds: string[];
  dismissedIds: string[];
};

const STATE_KEY = 'staff-notifications-state-v1';

export function StaffNotificationsView() {
  return USE_MOCK_API ? <DemoStaffNotificationsView /> : <LiveStaffNotificationsView />;
}

type LiveNotificationRecord = {
  id: string;
  subject: string | null;
  body: string;
  templateKey: string;
  subjectType: string;
  status: 'Sent' | 'Read';
  readAt: string | null;
  createdAt: string;
};

function notificationError(error: unknown) {
  return (error as ApiError)?.error?.message ?? 'Could not load notifications.';
}

function LiveStaffNotificationsView() {
  const { t, localizeDigits } = useLanguage();
  const [items, setItems] = useState<LiveNotificationRecord[]>([]);
  const [filter, setFilter] = useState<'All' | 'Unread' | NotificationCategory>('All');
  const [loading, setLoading] = useState(true);
  const [busy, setBusy] = useState('');
  const [error, setError] = useState('');

  async function load() {
    setLoading(true);
    setError('');
    try {
      setItems(await apiFetch<LiveNotificationRecord[]>('/staff/notifications'));
    } catch (cause) {
      setError(notificationError(cause));
    } finally {
      setLoading(false);
    }
  }

  useEffect(() => {
    void load();
  }, []);

  const unreadCount = items.filter((item) => item.status !== 'Read').length;
  const visibleItems = items.filter((item) => {
    if (filter === 'Unread') return item.status !== 'Read';
    if (filter === 'All') return true;
    const category = item.templateKey.toLowerCase().includes('task')
      ? 'Tasks'
      : item.templateKey.toLowerCase().includes('booking')
        ? 'Travellers'
        : 'Operations';
    return category === filter;
  });

  async function setRead(item: LiveNotificationRecord, read: boolean) {
    setBusy(item.id);
    setError('');
    try {
      await apiFetch(`/staff/notifications`, {
        method: 'PATCH',
        body: JSON.stringify({ id: item.id, action: read ? 'read' : 'unread' }),
      });
      setItems((current) => current.map((row) =>
        row.id === item.id
          ? { ...row, status: read ? 'Read' : 'Sent', readAt: read ? new Date().toISOString() : null }
          : row,
      ));
    } catch (cause) {
      setError(notificationError(cause));
    } finally {
      setBusy('');
    }
  }

  function categoryFor(item: LiveNotificationRecord): NotificationCategory {
    if (item.templateKey.toLowerCase().includes('task')) return 'Tasks';
    if (item.templateKey.toLowerCase().includes('booking')) return 'Travellers';
    return 'Operations';
  }

  const actionFor = (item: LiveNotificationRecord) => {
    if (item.templateKey.toLowerCase().includes('task')) return '/staff/checklist';
    if (item.subjectType.toLowerCase().includes('departure')) return '/staff/itinerary';
    return '/staff';
  };

  return (
    <section className="page-shell staff-page notifications-page">
      <Link className="staff-back-link" href="/staff"><span aria-hidden="true">←</span><span>{t('Back to dashboard')}</span></Link>
      <div className="staff-top notifications-hero">
        <div className="staff-top-copy"><span className="staff-live-badge"><i aria-hidden="true" /> {t('Operations inbox')}</span><h1>{t('Notifications')}</h1><p>{t('Live task and operations messages stored for your staff account.')}</p></div>
        <div className="notifications-hero-stat"><strong>{localizeDigits(unreadCount)}</strong><span>{unreadCount ? t('Unread alerts') : t('All caught up ✓')}</span></div>
      </div>
      {error && <p role="alert">{error}</p>}
      <div className="notifications-board">
        <div className="notifications-toolbar">
          <div className="notifications-tabs" role="group" aria-label={t('Notifications')}>
            {(['All', 'Unread', 'Tasks', 'Travellers', 'Operations'] as const).map((tab) => (
              <button key={tab} type="button" className={`notifications-tab${filter === tab ? ' is-active' : ''}`} onClick={() => setFilter(tab)}>
                {t(tab)} ({localizeDigits(tab === 'Unread' ? unreadCount : tab === 'All' ? items.length : items.filter((item) => categoryFor(item) === tab).length)})
              </button>
            ))}
          </div>
          <button type="button" className="notifications-mark-all" disabled={loading || !items.length} onClick={() => void load()}>{loading ? t('Refreshing…') : t('Refresh')}</button>
        </div>
        {loading ? <p role="status">Loading notifications…</p> : !visibleItems.length ? (
          <div className="notifications-empty"><h3>{t('No notifications in this view.')}</h3><p>{t('New task assignments and operations updates will appear here.')}</p></div>
        ) : (
          <div className="notifications-list">
            {visibleItems.map((item) => {
              const isRead = item.status === 'Read';
              const category = categoryFor(item);
              const tone = category === 'Tasks' ? 'amber' : category === 'Travellers' ? 'sky' : 'teal';
              return (
                <article className={`notification-card tone-${tone}${isRead ? ' is-read' : ' is-unread'}`} key={item.id}>
                  <div className={`notification-icon tone-${tone}`} aria-hidden="true">◈</div>
                  <div className="notification-body">
                    <div className="notification-meta"><span className="notification-cat-pill">{t(category)}</span><span className="notification-time">{new Date(item.createdAt).toLocaleString()}</span>{!isRead && <span className="notification-unread-pill"><i aria-hidden="true" /> {t('Unread')}</span>}</div>
                    <h3>{item.subject ?? item.templateKey}</h3><p>{item.body}</p>
                    <div className="notification-footer">
                      <Link className="notification-action-link" href={actionFor(item)}>{t('Open in staff workspace')} →</Link>
                      <button type="button" className="notification-ctrl-btn" disabled={busy === item.id} onClick={() => void setRead(item, !isRead)}>{isRead ? t('Mark unread') : t('Mark read')}</button>
                    </div>
                  </div>
                </article>
              );
            })}
          </div>
        )}
      </div>
    </section>
  );
}

function DemoStaffNotificationsView() {
  const { t, language, localizeDigits } = useLanguage();
  const tour = tours[0];
  const departure = tour.departures[0];

  const [pendingTasks, setPendingTasks] = useState(2);
  const [checkedTravellers, setCheckedTravellers] = useState(1);
  const [doneCheckpoints, setDoneCheckpoints] = useState(1);
  const [totalCheckpoints, setTotalCheckpoints] = useState(3);

  const [readIds, setReadIds] = useState<string[]>(['notif-schedule']);
  const [dismissedIds, setDismissedIds] = useState<string[]>([]);
  const [filter, setFilter] = useState<'All' | 'Unread' | NotificationCategory>(
    'All',
  );

  useEffect(() => {
    // Sync live counts from checklist, manifest, and checkpoints storage
    try {
      const savedChecklist = localStorage.getItem(
        'checklist-items-' + departure.id,
      );
      if (savedChecklist) {
        const list = JSON.parse(savedChecklist) as Array<{ done?: boolean }>;
        if (Array.isArray(list)) {
          setPendingTasks(list.filter((item) => !item.done).length);
        }
      }
    } catch {
      // keep default
    }

    try {
      const savedChecked = localStorage.getItem(
        'staff-manifest-checked-' + departure.id,
      );
      if (savedChecked) {
        const ids = JSON.parse(savedChecked) as string[];
        if (Array.isArray(ids)) setCheckedTravellers(ids.length);
      }
    } catch {
      // keep default
    }

    try {
      const savedCheckpoints = localStorage.getItem('tour-ostad-checkpoints');
      if (savedCheckpoints) {
        const cps = JSON.parse(savedCheckpoints) as Array<{
          tourId?: string;
          status?: string;
        }>;
        if (Array.isArray(cps)) {
          const sajekCps = cps.filter((c) => c.tourId === tour.id);
          if (sajekCps.length > 0) {
            setTotalCheckpoints(sajekCps.length);
            setDoneCheckpoints(
              sajekCps.filter((c) => c.status === 'done').length,
            );
          }
        }
      }
    } catch {
      // keep default
    }

    try {
      const savedNotice = localStorage.getItem(STATE_KEY);
      if (savedNotice) {
        const parsed = JSON.parse(savedNotice) as SavedNoticeState;
        if (Array.isArray(parsed.readIds)) setReadIds(parsed.readIds);
        if (Array.isArray(parsed.dismissedIds))
          setDismissedIds(parsed.dismissedIds);
      }
    } catch {
      localStorage.removeItem(STATE_KEY);
    }
  }, [departure.id, tour.id]);

  function persistState(nextRead: string[], nextDismissed: string[]) {
    setReadIds(nextRead);
    setDismissedIds(nextDismissed);
    localStorage.setItem(
      STATE_KEY,
      JSON.stringify({ readIds: nextRead, dismissedIds: nextDismissed }),
    );
  }

  const allNotifications: NotificationItem[] = useMemo(
    () => [
      {
        id: 'notif-checklist',
        category: 'Tasks',
        tone: pendingTasks > 0 ? 'amber' : 'mint',
        icon: '✓',
        title:
          pendingTasks > 0
            ? `${localizeDigits(pendingTasks)} ${t(pendingTasks === 1 ? 'departure task pending' : 'departure tasks pending')}`
            : t('All departure checklist tasks complete'),
        body:
          pendingTasks > 0
            ? language === 'bn'
              ? `ভ্রমণকারীদের বোর্ডিংয়ের আগে ${t(tour.title)}-এর বাকি যাত্রাপূর্ব কাজগুলো সম্পন্ন করুন।`
              : `Finish the remaining pre-departure readiness items for ${tour.title} before guest boarding.`
            : language === 'bn'
              ? `${t(tour.title)}-এর প্রতিটি যাত্রাপূর্ব প্রস্তুতি কাজ সম্পন্ন চিহ্নিত হয়েছে।`
              : `Every pre-departure checklist item for ${tour.title} has been marked ready.`,
        timestamp: t('Live · Updated now'),
        actionLabel: t('Open checklist →'),
        actionHref: '/staff/checklist',
      },
      {
        id: 'notif-care-note',
        category: 'Travellers',
        tone: 'sky',
        icon: '♧',
        title: `${t('Traveller roster:')} ${localizeDigits(checkedTravellers)}/${localizeDigits(travellerManifest.length)} ${t('checked in')}`,
        body: t(
          'Review guest care notes before departure — Nabila Karim (#TO-2617) noted a shellfish allergy and requested a front-row seat.',
        ),
        timestamp: t('15 mins ago'),
        actionLabel: t('View travellers →'),
        actionHref: '/staff/manifest',
      },
      {
        id: 'notif-convoy',
        category: 'Operations',
        tone: 'coral',
        icon: '!',
        title: t('Baghaihat convoy window & weather briefing'),
        body: t(
          'Operations desk confirmed the morning hill escort slot. Keep printed guest NID copies ready and log an incident immediately if convoy timing shifts.',
        ),
        timestamp: t('1 hour ago'),
        actionLabel: t('Report incident →'),
        actionHref: '/staff/incidents',
      },
      {
        id: 'notif-checkpoints',
        category: 'Operations',
        tone: 'mint',
        icon: '◈',
        title: `${t('Journey checkpoints:')} ${localizeDigits(doneCheckpoints)}/${localizeDigits(totalCheckpoints)} ${t('covered')}`,
        body: t(
          'Keep the office dashboard updated as you reach lunch stops, ridge viewpoints, and cottage check-in.',
        ),
        timestamp: t('Today · 12:40'),
        actionLabel: t('Manage checkpoints →'),
        actionHref: '/staff/checkpoints',
      },
      {
        id: 'notif-schedule',
        category: 'Tasks',
        tone: 'teal',
        icon: '◷',
        title: `${t('Departure scheduled')} · ${localizeDigits(departure.date)}`,
        body:
          language === 'bn'
            ? `${t(tour.title)} (${localizeDigits(departure.date)} – ${localizeDigits(departure.endDate)})-এর একত্রিত হওয়ার স্থান: ${t(departure.meetingPoint)}।`
            : `Meet-up at ${departure.meetingPoint} for ${tour.title} (${departure.date} – ${departure.endDate}).`,
        timestamp: t('Yesterday · 18:00'),
        actionLabel: t('View itinerary →'),
        actionHref: '/staff/itinerary',
      },
    ],
    [
      pendingTasks,
      checkedTravellers,
      doneCheckpoints,
      totalCheckpoints,
      tour.title,
      departure.date,
      departure.endDate,
      departure.meetingPoint,
      t,
      language,
      localizeDigits,
    ],
  );

  const activeItems = useMemo(
    () => allNotifications.filter((item) => !dismissedIds.includes(item.id)),
    [allNotifications, dismissedIds],
  );

  const unreadCount = useMemo(
    () => activeItems.filter((item) => !readIds.includes(item.id)).length,
    [activeItems, readIds],
  );

  const visibleItems = useMemo(() => {
    if (filter === 'All') return activeItems;
    if (filter === 'Unread')
      return activeItems.filter((item) => !readIds.includes(item.id));
    return activeItems.filter((item) => item.category === filter);
  }, [activeItems, filter, readIds]);

  function toggleRead(id: string) {
    const nextRead = readIds.includes(id)
      ? readIds.filter((item) => item !== id)
      : [...readIds, id];
    persistState(nextRead, dismissedIds);
  }

  function markAllRead() {
    const nextRead = Array.from(
      new Set([...readIds, ...activeItems.map((item) => item.id)]),
    );
    persistState(nextRead, dismissedIds);
  }

  function dismissItem(id: string) {
    const nextDismissed = [...dismissedIds, id];
    persistState(readIds, nextDismissed);
  }

  function restoreDismissed() {
    persistState(readIds, []);
  }

  return (
    <section className="page-shell staff-page notifications-page">
      <Link className="staff-back-link" href="/staff">
        <span className="staff-back-arrow" aria-hidden="true">
          ←
        </span>
        <span>{t('Back to dashboard')}</span>
      </Link>

      {/* Emerald Operations Inbox Banner */}
      <div className="staff-top notifications-hero">
        <div className="staff-top-copy">
          <span className="staff-live-badge">
            <i aria-hidden="true" /> {t('Operations inbox')} · {t(tour.title)}
          </span>
          <h1>{t('Notifications')}</h1>
          <p>
            {t(
              'Live departure alerts, guest care reminders, checkpoint updates, and dispatches from the office team.',
            )}
          </p>
        </div>

        <div className="notifications-hero-stat">
          <strong>{localizeDigits(unreadCount)}</strong>
          <span>
            {unreadCount === 0 ? t('All caught up ✓') : t('Unread alerts')}
          </span>
        </div>
      </div>

      {/* Main Inbox Board */}
      <div className="notifications-board">
        <div className="notifications-toolbar">
          <div
            className="notifications-tabs"
            role="group"
            aria-label={t('Notifications')}
          >
            {(
              ['All', 'Unread', 'Tasks', 'Travellers', 'Operations'] as const
            ).map((tab) => {
              const count =
                tab === 'All'
                  ? activeItems.length
                  : tab === 'Unread'
                    ? unreadCount
                    : activeItems.filter((item) => item.category === tab).length;
              return (
                <button
                  key={tab}
                  type="button"
                  className={`notifications-tab${filter === tab ? ' is-active' : ''}`}
                  onClick={() => setFilter(tab)}
                >
                  {t(tab)} ({localizeDigits(count)})
                </button>
              );
            })}
          </div>

          <div className="notifications-toolbar-actions">
            {unreadCount > 0 && (
              <button
                type="button"
                className="notifications-mark-all"
                onClick={markAllRead}
              >
                {t('✓ Mark all as read')}
              </button>
            )}
            {dismissedIds.length > 0 && (
              <button
                type="button"
                className="notifications-mark-all"
                onClick={restoreDismissed}
              >
                {t('Restore dismissed')} ({localizeDigits(dismissedIds.length)})
              </button>
            )}
          </div>
        </div>

        <div className="notifications-list">
          {visibleItems.length === 0 ? (
            <div className="notifications-empty">
              <div className="notifications-empty-icon" aria-hidden="true">
                ✦
              </div>
              <h3>
                {filter === 'Unread'
                  ? t('You are all caught up!')
                  : t('No notifications in this view.')}
              </h3>
              <p>
                {filter === 'Unread'
                  ? t('Every active field alert has been reviewed.')
                  : t(
                      'Switch tabs or restore dismissed notifications to view earlier updates.',
                    )}
              </p>
              <button
                type="button"
                className="soft-button"
                onClick={() => {
                  setFilter('All');
                  if (activeItems.length === 0) restoreDismissed();
                }}
              >
                {t('Show all notifications')}
              </button>
            </div>
          ) : (
            visibleItems.map((item) => {
              const isRead = readIds.includes(item.id);
              return (
                <article
                  key={item.id}
                  className={`notification-card tone-${item.tone}${isRead ? ' is-read' : ' is-unread'}`}
                >
                  <div
                    className={`notification-icon tone-${item.tone}`}
                    aria-hidden="true"
                  >
                    {item.icon}
                  </div>

                  <div className="notification-body">
                    <div className="notification-meta">
                      <span className="notification-cat-pill">
                        {t(item.category)}
                      </span>
                      <span className="notification-time">
                        {item.timestamp}
                      </span>
                      {!isRead && (
                        <span className="notification-unread-pill">
                          <i aria-hidden="true" /> {t('Unread')}
                        </span>
                      )}
                    </div>

                    <h3>{item.title}</h3>
                    <p>{item.body}</p>

                    <div className="notification-footer">
                      <Link
                        className="notification-action-link"
                        href={item.actionHref}
                      >
                        {item.actionLabel}
                      </Link>
                      <div className="notification-card-controls">
                        <button
                          type="button"
                          className="notification-ctrl-btn"
                          onClick={() => toggleRead(item.id)}
                        >
                          {isRead ? t('Mark unread') : t('Mark read')}
                        </button>
                        <button
                          type="button"
                          className="notification-ctrl-btn is-muted"
                          aria-label={`${t('Dismiss')} ${item.title}`}
                          onClick={() => dismissItem(item.id)}
                        >
                          {t('Dismiss')}
                        </button>
                      </div>
                    </div>
                  </div>
                </article>
              );
            })
          )}
        </div>
      </div>
    </section>
  );
}
