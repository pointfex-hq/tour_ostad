'use client';

import './checkpoint-manager.css';
import { FormEvent, useEffect, useMemo, useState } from 'react';
import { StyledDropdown } from '@/components/styled-dropdown';
import { LiveCheckpoints } from './live-checkpoints';
import { tours } from '@/lib/mock-data';
import { useLanguage } from '@/components/language-provider';
import { pushAdminNotification } from '@/lib/admin-store';

type CheckpointStatus = 'upcoming' | 'in_progress' | 'done';

type Checkpoint = {
  id: string;
  tourId: string;
  title: string;
  location: string;
  scheduledTime: string;
  status: CheckpointStatus;
  updatedAt: string;
};

type Mode = 'staff' | 'admin';

const STORAGE_KEY = 'tour-ostad-checkpoints';

const initialCheckpoints: Checkpoint[] = [
  {
    id: 'cp-1',
    tourId: 'pkg-sajek',
    title: 'Meet-up and departure',
    location: 'Dhanmondi, Dhaka',
    scheduledTime: '06:30',
    status: 'done',
    updatedAt: 'Today, 06:42',
  },
  {
    id: 'cp-2',
    tourId: 'pkg-sajek',
    title: 'Lunch stop',
    location: 'Comilla',
    scheduledTime: '13:00',
    status: 'in_progress',
    updatedAt: 'Today, 12:40',
  },
  {
    id: 'cp-3',
    tourId: 'pkg-sajek',
    title: 'Guesthouse check-in',
    location: 'Sajek',
    scheduledTime: '17:30',
    status: 'upcoming',
    updatedAt: 'Not started',
  },
  {
    id: 'cp-4',
    tourId: 'pkg-saint-martin',
    title: 'Ferry boarding',
    location: 'Teknaf',
    scheduledTime: '07:00',
    status: 'upcoming',
    updatedAt: 'Not started',
  },
];

const STATUS_LABELS: Record<CheckpointStatus, string> = {
  done: 'Done',
  in_progress: 'In progress',
  upcoming: 'Upcoming',
};

const LABEL_TO_STATUS: Record<string, CheckpointStatus> = {
  Upcoming: 'upcoming',
  'In progress': 'in_progress',
  Done: 'done',
};

const STATUS_OPTIONS = ['Upcoming', 'In progress', 'Done'];

const TIME_VALUE_RE = /^\d{2}:\d{2}$/;

export function CheckpointManager({ mode }: { mode: Mode }) {
  return process.env.NEXT_PUBLIC_USE_MOCK_API === 'false' ? (
    <LiveCheckpoints mode={mode} />
  ) : (
    <DemoCheckpoints mode={mode} />
  );
}

function DemoCheckpoints({ mode }: { mode: Mode }) {
  const { t, localizeDigits } = useLanguage();
  const [selectedTour, setSelectedTour] = useState(tours[0].title);
  const [items, setItems] = useState<Checkpoint[]>(initialCheckpoints);
  const [title, setTitle] = useState('');
  const [location, setLocation] = useState('');
  const [scheduledTime, setScheduledTime] = useState('');
  const [message, setMessage] = useState('');

  // Inline edit state
  const [editingId, setEditingId] = useState<string | null>(null);
  const [editTitle, setEditTitle] = useState('');
  const [editLocation, setEditLocation] = useState('');
  const [editTime, setEditTime] = useState('');
  const [editStatus, setEditStatus] = useState<CheckpointStatus>('upcoming');

  // Inline delete confirmation state
  const [deletingId, setDeletingId] = useState<string | null>(null);

  useEffect(() => {
    const saved = window.localStorage.getItem(STORAGE_KEY);
    if (saved) {
      try {
        setItems(JSON.parse(saved) as Checkpoint[]);
      } catch {
        window.localStorage.removeItem(STORAGE_KEY);
      }
    }
  }, []);

  function persist(next: Checkpoint[]) {
    setItems(next);
    window.localStorage.setItem(STORAGE_KEY, JSON.stringify(next));
  }

  function toggleStatus(id: string) {
    const target = items.find((item) => item.id === id);
    const next: Checkpoint[] = items.map((item) =>
      item.id === id
        ? {
            ...item,
            status: item.status === 'done' ? 'upcoming' : 'done',
            updatedAt:
              item.status === 'done' ? 'Reopened just now' : 'Updated just now',
          }
        : item,
    );
    persist(next);
    setDeletingId(null);
    setMessage('Checkpoint status saved locally.');
    if (mode === 'staff' && target) {
      const staffName = localStorage.getItem('staff-name') || 'Staff guide';
      const becameDone = target.status !== 'done';
      pushAdminNotification({
        category: 'Staff Activity',
        severity: becameDone ? 'success' : 'warning',
        icon: '◇',
        title: `${staffName} ${becameDone ? 'completed' : 'reopened'} checkpoint: ${target.title}`,
        body: `Journey stop "${target.title}" at ${target.location} (${selectedTour}) was marked ${becameDone ? 'Done' : 'Upcoming'}.`,
        actor: `Staff · ${staffName}`,
        actionLabel: 'Inspect checkpoints →',
        actionHref: '/admin/tours',
      });
    }
  }

  function startEdit(item: Checkpoint) {
    setDeletingId(null);
    setEditingId(item.id);
    setEditTitle(item.title);
    setEditLocation(item.location);
    setEditTime(TIME_VALUE_RE.test(item.scheduledTime) ? item.scheduledTime : '');
    setEditStatus(item.status);
  }

  function cancelEdit() {
    setEditingId(null);
  }

  function saveEdit(event: FormEvent, id: string) {
    event.preventDefault();
    if (!editTitle.trim() || !editLocation.trim()) return;
    const next: Checkpoint[] = items.map((item) =>
      item.id === id
        ? {
            ...item,
            title: editTitle.trim(),
            location: editLocation.trim(),
            scheduledTime: editTime || 'Flexible',
            status: editStatus,
            updatedAt: 'Edited just now',
          }
        : item,
    );
    persist(next);
    setEditingId(null);
    setMessage('Checkpoint updated.');
    if (mode === 'staff') {
      const staffName = localStorage.getItem('staff-name') || 'Staff guide';
      pushAdminNotification({
        category: 'Staff Activity',
        severity: 'info',
        icon: '◇',
        title: `${staffName} edited checkpoint: ${editTitle.trim()}`,
        body: `Updated stop details for ${selectedTour} (${editLocation.trim()} · ${editTime || 'Flexible'} · ${STATUS_LABELS[editStatus]}).`,
        actor: `Staff · ${staffName}`,
        actionLabel: 'Inspect checkpoints →',
        actionHref: '/admin/tours',
      });
    }
  }

  function confirmDelete(id: string) {
    const target = items.find((item) => item.id === id);
    const next = items.filter((item) => item.id !== id);
    persist(next);
    setDeletingId(null);
    if (editingId === id) setEditingId(null);
    setMessage('Checkpoint deleted.');
    if (mode === 'staff' && target) {
      const staffName = localStorage.getItem('staff-name') || 'Staff guide';
      pushAdminNotification({
        category: 'Staff Activity',
        severity: 'warning',
        icon: '◇',
        title: `${staffName} deleted checkpoint: ${target.title}`,
        body: `Removed stop "${target.title}" (${target.location}) from ${selectedTour}.`,
        actor: `Staff · ${staffName}`,
        actionLabel: 'Inspect checkpoints →',
        actionHref: '/admin/tours',
      });
    }
  }

  function addCheckpoint(event: FormEvent) {
    event.preventDefault();
    if (!title.trim() || !location.trim()) return;
    const selectedTourId =
      tours.find((item) => item.title === selectedTour)?.id ?? tours[0].id;
    const createdTitle = title.trim();
    const createdLoc = location.trim();
    const createdTime = scheduledTime || 'Flexible';
    const next: Checkpoint[] = [
      ...items,
      {
        id: `cp-${Date.now()}`,
        tourId: selectedTourId,
        title: createdTitle,
        location: createdLoc,
        scheduledTime: createdTime,
        status: 'upcoming',
        updatedAt: 'Not started',
      },
    ];
    persist(next);
    setTitle('');
    setLocation('');
    setScheduledTime('');
    setMessage('New checkpoint added to this journey.');
    if (mode === 'staff') {
      const staffName = localStorage.getItem('staff-name') || 'Staff guide';
      pushAdminNotification({
        category: 'Staff Activity',
        severity: 'info',
        icon: '◇',
        title: `${staffName} added checkpoint: ${createdTitle}`,
        body: `New stop logged at ${createdLoc} (${createdTime}) for ${selectedTour}.`,
        actor: `Staff · ${staffName}`,
        actionLabel: 'Inspect checkpoints →',
        actionHref: '/admin/tours',
      });
    }
  }

  const selectedTourId =
    tours.find((item) => item.title === selectedTour)?.id ?? tours[0].id;
  const visible = useMemo(
    () => items.filter((item) => item.tourId === selectedTourId),
    [items, selectedTourId],
  );
  const completed = visible.filter((item) => item.status === 'done').length;
  const progressPct = visible.length
    ? Math.round((completed / visible.length) * 100)
    : 0;
  const tour = tours.find((item) => item.id === selectedTourId) ?? tours[0];
  const allDone = completed === visible.length && visible.length > 0;

  return (
    <section
      className={`checkpoint-manager ${mode === 'admin' ? 'admin-monitor' : ''}`}
    >
      <div className="checkpoint-toolbar">
        <div className="checkpoint-tour-picker">
          <StyledDropdown
            label="Tour journey"
            value={selectedTour}
            onChange={(nextTour) => {
              setSelectedTour(nextTour);
              setEditingId(null);
              setDeletingId(null);
            }}
            options={tours.map((item) => item.title)}
          />
        </div>
        <div className="checkpoint-summary-card">
          <div className="checkpoint-summary-numbers">
            <strong>
              {localizeDigits(completed)}/{localizeDigits(visible.length)}
            </strong>
            <span className="checkpoint-pct-pill">
              {localizeDigits(progressPct)}%
            </span>
          </div>
          <span className="checkpoint-summary-label">
            {t('checkpoints covered')}
          </span>
        </div>
      </div>

      <div className="checkpoint-heading">
        <div>
          <div className="eyebrow">
            {mode === 'admin'
              ? t('Live tour monitoring')
              : t('Staff journey updates')}
          </div>
          <h2>{t(tour.title)}</h2>
          <p>
            {mode === 'admin'
              ? t('Monitor progress reported by the assigned staff team.')
              : t(
                  'Add, update, or remove stops as the journey evolves and keep the office updated.',
                )}
          </p>
        </div>
        <span className={`checkpoint-overall-status${allDone ? ' is-done' : ''}`}>
          <i aria-hidden="true" />
          {allDone ? t('On track') : t('In progress')}
        </span>
      </div>

      <div
        className="checkpoint-progress"
        aria-label={`Journey progress ${progressPct}%`}
      >
        <span style={{ width: `${progressPct}%` }} />
      </div>

      <div className="checkpoint-list">
        {visible.length === 0 && (
          <div className="empty-state">
            {t('No checkpoints yet for this tour.')}
          </div>
        )}
        {visible.map((item) => {
          const isEditing = mode === 'staff' && editingId === item.id;
          const isDeleting = mode === 'staff' && deletingId === item.id;

          if (isEditing) {
            return (
              <article
                className={`checkpoint-item checkpoint-item-editing ${editStatus}`}
                key={item.id}
              >
                <form
                  className="checkpoint-edit-form"
                  onSubmit={(event) => saveEdit(event, item.id)}
                  onKeyDown={(event) => {
                    if (event.key === 'Escape') cancelEdit();
                  }}
                >
                  <div className="checkpoint-edit-head">
                    <span className="staff-eyebrow">
                      {t('Editing checkpoint')}
                    </span>
                    <strong>{t(item.title)}</strong>
                  </div>
                  <div className="checkpoint-edit-grid">
                    <label className="form-field checkpoint-input-field">
                      <span>{t('Checkpoint name')}</span>
                      <input
                        value={editTitle}
                        onChange={(event) => setEditTitle(event.target.value)}
                        required
                        placeholder={t('e.g. Viewpoint stop')}
                      />
                    </label>
                    <label className="form-field checkpoint-input-field">
                      <span>{t('Location')}</span>
                      <input
                        value={editLocation}
                        onChange={(event) => setEditLocation(event.target.value)}
                        required
                        placeholder={t('e.g. Ruilui Para')}
                      />
                    </label>
                    <label className="form-field checkpoint-input-field">
                      <span>{t('Scheduled time')}</span>
                      <span className="checkpoint-time-box">
                        <span className="checkpoint-time-icon" aria-hidden="true">
                          ◷
                        </span>
                        <input
                          value={editTime}
                          onChange={(event) => setEditTime(event.target.value)}
                          type="time"
                        />
                      </span>
                    </label>
                    <div className="form-field checkpoint-input-field checkpoint-status-select">
                      <span>{t('Status')}</span>
                      <StyledDropdown
                        label="Status"
                        value={STATUS_LABELS[editStatus]}
                        options={STATUS_OPTIONS}
                        onChange={(label) =>
                          setEditStatus(LABEL_TO_STATUS[label] ?? 'upcoming')
                        }
                      />
                    </div>
                  </div>
                  <div className="checkpoint-edit-actions">
                    <button
                      type="submit"
                      className="primary-button checkpoint-action-btn"
                    >
                      {t('Save changes')}
                    </button>
                    <button
                      type="button"
                      className="soft-button checkpoint-action-btn"
                      onClick={cancelEdit}
                    >
                      {t('Cancel')}
                    </button>
                  </div>
                </form>
              </article>
            );
          }

          return (
            <article className={`checkpoint-item ${item.status}`} key={item.id}>
              <div className="checkpoint-marker" aria-hidden="true">
                {item.status === 'done'
                  ? '✓'
                  : item.status === 'in_progress'
                    ? '●'
                    : '○'}
              </div>

              <div className="checkpoint-main">
                <h3>{t(item.title)}</h3>
                <div className="checkpoint-meta-row">
                  <span className="checkpoint-meta-chip">
                    ↗ {t(item.location)}
                  </span>
                  <span className="checkpoint-meta-chip">
                    ◷ {localizeDigits(t(item.scheduledTime))}
                  </span>
                </div>
                <small className="checkpoint-updated">
                  {t('Last update:')} {localizeDigits(t(item.updatedAt))}
                </small>
              </div>

              <div className="checkpoint-actions">
                {isDeleting ? (
                  <div className="checkpoint-delete-confirm" role="alert">
                    <span>{t('Delete stop?')}</span>
                    <button
                      type="button"
                      className="red-button checkpoint-confirm-btn"
                      onClick={() => confirmDelete(item.id)}
                    >
                      {t('Confirm delete')}
                    </button>
                    <button
                      type="button"
                      className="soft-button checkpoint-confirm-btn"
                      onClick={() => setDeletingId(null)}
                    >
                      {t('Cancel')}
                    </button>
                  </div>
                ) : (
                  <>
                    <span className={`checkpoint-status-pill is-${item.status}`}>
                      <i aria-hidden="true" />
                      {t(STATUS_LABELS[item.status])}
                    </span>
                    {mode === 'staff' && (
                      <>
                        <button
                          type="button"
                          className={
                            item.status === 'done'
                              ? 'soft-button checkpoint-action-btn'
                              : 'primary-button checkpoint-action-btn'
                          }
                          onClick={() => toggleStatus(item.id)}
                        >
                          {item.status === 'done'
                            ? t('Reopen')
                            : t('Mark done')}
                        </button>
                        <div className="checkpoint-util-group">
                          <button
                            type="button"
                            className="checkpoint-util-btn"
                            aria-label={`${t('Edit')} ${t(item.title)}`}
                            onClick={() => startEdit(item)}
                          >
                            {t('Edit')}
                          </button>
                          <button
                            type="button"
                            className="checkpoint-util-btn is-danger"
                            aria-label={`${t('Delete')} ${t(item.title)}`}
                            onClick={() => {
                              setEditingId(null);
                              setDeletingId(item.id);
                            }}
                          >
                            {t('Delete')}
                          </button>
                        </div>
                      </>
                    )}
                  </>
                )}
              </div>
            </article>
          );
        })}
      </div>

      {mode === 'staff' ? (
        <form className="checkpoint-add-form" onSubmit={addCheckpoint}>
          <div className="checkpoint-add-head">
            <h3>{t('Add a checkpoint')}</h3>
            <p>
              {t(
                'Log an upcoming stop, transfer, or rest point for this departure.',
              )}
            </p>
          </div>
          <div className="checkpoint-add-grid">
            <label className="form-field checkpoint-input-field">
              <span>{t('Checkpoint name')}</span>
              <input
                value={title}
                onChange={(event) => setTitle(event.target.value)}
                required
                placeholder={t('e.g. Viewpoint stop')}
              />
            </label>
            <label className="form-field checkpoint-input-field">
              <span>{t('Location')}</span>
              <input
                value={location}
                onChange={(event) => setLocation(event.target.value)}
                required
                placeholder={t('e.g. Ruilui Para')}
              />
            </label>
            <label className="form-field checkpoint-input-field">
              <span>{t('Scheduled time')}</span>
              <span className="checkpoint-time-box">
                <span className="checkpoint-time-icon" aria-hidden="true">
                  ◷
                </span>
                <input
                  value={scheduledTime}
                  onChange={(event) => setScheduledTime(event.target.value)}
                  type="time"
                />
              </span>
            </label>
          </div>
          <button className="primary-button checkpoint-add-btn" type="submit">
            {t('Add checkpoint')}
          </button>
        </form>
      ) : (
        <p className="checkpoint-api-note">
          Admin monitoring reads the shared checkpoint resource. Backend target:{' '}
          `GET /api/v1/admin/departures/:departureId/checkpoints`.
        </p>
      )}

      {message && (
        <p className="status admin-feedback" role="status">
          {t(message)}
        </p>
      )}
    </section>
  );
}
