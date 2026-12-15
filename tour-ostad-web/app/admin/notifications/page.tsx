'use client';

import { useEffect, useMemo, useState } from 'react';
import Link from 'next/link';
import { AdminShell } from '@/components/admin-shell';
import { useLanguage } from '@/components/language-provider';
import { USE_MOCK_API } from '@/lib/runtime-mode';
import { LiveAdminNotifications } from '@/components/live-admin-notifications';
import {
  DEFAULT_ADMIN_NOTIFICATIONS,
  readStore,
  STORE_EVENT,
  STORE_KEYS,
  writeStore,
  type AdminNotificationCategory,
  type AdminNotificationItem,
} from '@/lib/admin-store';

type FilterTab = 'All' | 'Unread' | AdminNotificationCategory;

const TABS: FilterTab[] = [
  'All',
  'Unread',
  'Payments',
  'Custom Requests',
  'Staff Activity',
  'Tours & Operations',
];

function severityToneClass(severity: AdminNotificationItem['severity']) {
  if (severity === 'success') return 'tone-mint';
  if (severity === 'warning') return 'tone-amber';
  if (severity === 'urgent') return 'tone-coral';
  return 'tone-sky';
}

function severityBadgeClass(severity: AdminNotificationItem['severity']) {
  if (severity === 'success') return 'is-teal';
  if (severity === 'warning') return 'is-amber';
  if (severity === 'urgent') return 'is-cancelled';
  return 'is-sky';
}

export default function AdminNotificationsPage() {
  return USE_MOCK_API ? <DemoAdminNotificationsPage /> : <LiveAdminNotifications />;
}

function DemoAdminNotificationsPage() {
  const { t, localizeDigits } = useLanguage();
  const [items, setItems] = useState<AdminNotificationItem[]>(
    DEFAULT_ADMIN_NOTIFICATIONS,
  );
  const [filter, setFilter] = useState<FilterTab>('All');
  const [query, setQuery] = useState('');

  useEffect(() => {
    const sync = () =>
      setItems(
        readStore<AdminNotificationItem[]>(
          STORE_KEYS.notifications,
          DEFAULT_ADMIN_NOTIFICATIONS,
        ),
      );
    sync();
    window.addEventListener(STORE_EVENT, sync);
    window.addEventListener('storage', sync);
    return () => {
      window.removeEventListener(STORE_EVENT, sync);
      window.removeEventListener('storage', sync);
    };
  }, []);

  function persist(next: AdminNotificationItem[]) {
    setItems(next);
    writeStore(STORE_KEYS.notifications, next);
  }

  function toggleRead(id: string) {
    persist(
      items.map((item) =>
        item.id === id ? { ...item, read: !item.read } : item,
      ),
    );
  }

  function markAllRead() {
    persist(items.map((item) => (item.dismissed ? item : { ...item, read: true })));
  }

  function dismissItem(id: string) {
    persist(
      items.map((item) =>
        item.id === id ? { ...item, dismissed: true, read: true } : item,
      ),
    );
  }

  function restoreDismissed() {
    persist(items.map((item) => ({ ...item, dismissed: false })));
  }

  const activeItems = useMemo(
    () => items.filter((item) => !item.dismissed),
    [items],
  );
  const dismissedCount = items.length - activeItems.length;
  const unreadCount = activeItems.filter((item) => !item.read).length;

  const visible = useMemo(() => {
    const needle = query.trim().toLowerCase();
    return activeItems.filter((item) => {
      if (filter === 'Unread' && item.read) return false;
      if (filter !== 'All' && filter !== 'Unread' && item.category !== filter) {
        return false;
      }
      if (!needle) return true;
      return [item.title, item.body, item.actor, item.category]
        .join(' ')
        .toLowerCase()
        .includes(needle);
    });
  }, [activeItems, filter, query]);

  const paymentCount = activeItems.filter(
    (i) => i.category === 'Payments',
  ).length;
  const customReqCount = activeItems.filter(
    (i) => i.category === 'Custom Requests',
  ).length;
  const staffActCount = activeItems.filter(
    (i) => i.category === 'Staff Activity',
  ).length;

  return (
    <AdminShell
      eyebrow="Real-Time Company Alert Stream"
      title="Admin notifications"
      subtitle="Live notifications whenever customers submit custom tour requests, SSLCommerz payments occur, tour inventory updates, or staff take action in the Staff Panel."
      heroAction={
        <div className="admin-hero-stat">
          <strong>{localizeDigits(unreadCount)}</strong>
          <span>
            {unreadCount === 0 ? t('All caught up ✓') : t('Unread alerts')}
          </span>
        </div>
      }
    >
      {/* KPI Strip */}
      <div className="admin-kpi-grid">
        <div className="admin-kpi-card">
          <div className="admin-kpi-top">
            <span>{t('Unread alerts')}</span>
            <span className="admin-kpi-icon tone-amber">◌</span>
          </div>
          <strong>{localizeDigits(unreadCount)}</strong>
          <small>
            {unreadCount === 0
              ? t('Inbox completely clear')
              : t('Awaiting review')}
          </small>
        </div>
        <div className="admin-kpi-card">
          <div className="admin-kpi-top">
            <span>{t('Payments & SSLCommerz')}</span>
            <span className="admin-kpi-icon tone-teal">৳</span>
          </div>
          <strong>{localizeDigits(paymentCount)}</strong>
          <small>{t('Checkout & settlement updates')}</small>
        </div>
        <div className="admin-kpi-card">
          <div className="admin-kpi-top">
            <span>{t('Custom tour requests')}</span>
            <span className="admin-kpi-icon tone-sky">✎</span>
          </div>
          <strong>{localizeDigits(customReqCount)}</strong>
          <small>{t('New customer trip inquiries')}</small>
        </div>
        <div className="admin-kpi-card">
          <div className="admin-kpi-top">
            <span>{t('Staff panel activity')}</span>
            <span className="admin-kpi-icon tone-mint">◈</span>
          </div>
          <strong>{localizeDigits(staffActCount)}</strong>
          <small>{t('Checkpoints, checklists & incidents')}</small>
        </div>
      </div>

      {/* Main Notifications Stream Card */}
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
                'Search notifications by traveller, staff, tour, or event...',
              )}
              aria-label={t('Admin notifications')}
            />
          </div>

          <div style={{ display: 'flex', gap: 8, flexWrap: 'wrap' }}>
            {unreadCount > 0 && (
              <button
                type="button"
                className="soft-button"
                onClick={markAllRead}
              >
                {t('✓ Mark all as read')}
              </button>
            )}
            {dismissedCount > 0 && (
              <button
                type="button"
                className="admin-row-btn"
                onClick={restoreDismissed}
              >
                {t('Restore dismissed')} ({localizeDigits(dismissedCount)})
              </button>
            )}
          </div>
        </div>

        <div
          className="admin-filter-tabs"
          role="group"
          aria-label={t('Notifications')}
        >
          {TABS.map((tab) => {
            const count =
              tab === 'All'
                ? activeItems.length
                : tab === 'Unread'
                  ? unreadCount
                  : activeItems.filter((i) => i.category === tab).length;
            return (
              <button
                key={tab}
                type="button"
                className={`admin-tab-btn${filter === tab ? ' is-active' : ''}`}
                onClick={() => setFilter(tab)}
              >
                {t(tab)} ({localizeDigits(count)})
              </button>
            );
          })}
        </div>

        <div className="admin-notif-list">
          {visible.length === 0 ? (
            <div className="admin-notif-empty">
              <div className="admin-kpi-icon tone-teal" style={{ margin: '0 auto 8px' }}>
                ✦
              </div>
              <h3>
                {filter === 'Unread'
                  ? t('You are all caught up!')
                  : t('No notifications in this view.')}
              </h3>
              <p>
                {filter === 'Unread'
                  ? t(
                      'Every payment, custom request, tour, and staff alert has been reviewed.',
                    )
                  : t(
                      'Switch tabs or restore dismissed notifications to view earlier updates.',
                    )}
              </p>
              <button
                type="button"
                className="soft-button"
                onClick={() => {
                  setFilter('All');
                  setQuery('');
                  if (activeItems.length === 0) restoreDismissed();
                }}
              >
                {t('Show all notifications')}
              </button>
            </div>
          ) : (
            visible.map((item) => (
              <article
                key={item.id}
                className={`admin-notif-card${item.read ? ' is-read' : ' is-unread'} sev-${item.severity}`}
              >
                <div
                  className={`admin-kpi-icon ${severityToneClass(item.severity)} admin-notif-icon`}
                  aria-hidden="true"
                >
                  {item.icon}
                </div>

                <div className="admin-notif-body">
                  <div className="admin-notif-meta">
                    <span
                      className={`admin-badge ${severityBadgeClass(item.severity)}`}
                    >
                      {t(item.category)}
                    </span>
                    <span className="admin-notif-actor">{item.actor}</span>
                    <span className="admin-notif-time">
                      · {localizeDigits(item.timestamp)}
                    </span>
                    {!item.read && (
                      <span className="admin-notif-unread-pill">
                        <i aria-hidden="true" /> {t('Unread')}
                      </span>
                    )}
                  </div>

                  <h3>{item.title}</h3>
                  <p>{item.body}</p>

                  <div className="admin-notif-footer">
                    <Link
                      href={item.actionHref}
                      className="admin-row-btn"
                      onClick={() => {
                        if (!item.read) toggleRead(item.id);
                      }}
                    >
                      {t(item.actionLabel)}
                    </Link>

                    <div className="admin-notif-controls">
                      <button
                        type="button"
                        className="admin-notif-btn"
                        onClick={() => toggleRead(item.id)}
                      >
                        {item.read ? t('Mark unread') : t('Mark read')}
                      </button>
                      <button
                        type="button"
                        className="admin-notif-btn is-muted"
                        onClick={() => dismissItem(item.id)}
                      >
                        {t('Dismiss')}
                      </button>
                    </div>
                  </div>
                </div>
              </article>
            ))
          )}
        </div>
      </section>
    </AdminShell>
  );
}
