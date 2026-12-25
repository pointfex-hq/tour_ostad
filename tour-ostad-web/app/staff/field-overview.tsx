'use client';

import { FormEvent, useState, useEffect } from 'react';
import { guests } from './manifest/roster';
import Link from 'next/link';
import { tours } from '@/lib/mock-data';
import { StyledDropdown } from '@/components/styled-dropdown';
import { useLanguage } from '@/components/language-provider';
import { pushAdminNotification } from '@/lib/admin-store';
import { apiFetch, type ApiError } from '@/lib/api-client';
import { USE_MOCK_API } from '@/lib/runtime-mode';

type ChecklistTask = {
  id: string;
  label: string;
  category: string;
  done: boolean;
};

const CATEGORIES = [
  'Transport',
  'Stay',
  'Logistics',
  'Safety',
  'Briefing',
  'Other',
];

const DEFAULT_TASKS: ChecklistTask[] = [
  { id: 'task-1', label: 'Vehicle confirmed', category: 'Transport', done: true },
  { id: 'task-2', label: 'Guesthouse called', category: 'Stay', done: true },
  { id: 'task-3', label: 'Welcome kits packed', category: 'Logistics', done: false },
  { id: 'task-4', label: 'Weather checked', category: 'Safety', done: false },
];

type AssignedDeparture = {
  id: string;
  tourTitle: string;
  startDate: string;
  meetingPoint: string;
};

type LiveTask = {
  id: string;
  departureId: string | null;
  title: string;
  description: string;
  status: 'Pending' | 'InProgress' | 'Completed' | 'Blocked';
  priority: string;
  dueAt: string;
};

function liveError(error: unknown) {
  return (error as ApiError)?.error?.message ?? 'Could not load departure tasks.';
}

function LiveFieldOverview() {
  const { t, localizeDigits } = useLanguage();
  const [departures, setDepartures] = useState<AssignedDeparture[]>([]);
  const [selectedId, setSelectedId] = useState('');
  const [items, setItems] = useState<LiveTask[]>([]);
  const [loadingDepartures, setLoadingDepartures] = useState(true);
  const [loadingTasks, setLoadingTasks] = useState(false);
  const [busyId, setBusyId] = useState('');
  const [error, setError] = useState('');
  const [notice, setNotice] = useState('');

  useEffect(() => {
    const controller = new AbortController();
    apiFetch<AssignedDeparture[]>('/staff/my-departures', { signal: controller.signal })
      .then((rows) => {
        setDepartures(rows);
        setSelectedId(rows[0]?.id ?? '');
      })
      .catch((cause: unknown) => {
        if (!controller.signal.aborted) setError(liveError(cause));
      })
      .finally(() => {
        if (!controller.signal.aborted) setLoadingDepartures(false);
      });
    return () => controller.abort();
  }, []);

  useEffect(() => {
    if (!selectedId) {
      setItems([]);
      return;
    }
    const controller = new AbortController();
    setLoadingTasks(true);
    setError('');
    apiFetch<LiveTask[]>(`/tasks?departureId=${encodeURIComponent(selectedId)}`, {
      signal: controller.signal,
    })
      .then(setItems)
      .catch((cause: unknown) => {
        if (!controller.signal.aborted) setError(liveError(cause));
      })
      .finally(() => {
        if (!controller.signal.aborted) setLoadingTasks(false);
      });
    return () => controller.abort();
  }, [selectedId]);

  async function updateStatus(task: LiveTask, status: LiveTask['status']) {
    setBusyId(task.id);
    setError('');
    setNotice('');
    try {
      await apiFetch(`/tasks/${task.id}`, {
        method: 'PATCH',
        body: JSON.stringify({ status }),
      });
      setItems((current) => current.map((item) =>
        item.id === task.id ? { ...item, status } : item,
      ));
      setNotice(`“${task.title}” updated.`);
    } catch (cause) {
      setError(liveError(cause));
    } finally {
      setBusyId('');
    }
  }

  const completed = items.filter((item) => item.status === 'Completed').length;
  const progress = items.length ? Math.round((completed / items.length) * 100) : 0;
  const departure = departures.find((item) => item.id === selectedId);

  if (loadingDepartures) return <section className="page-shell staff-page"><p role="status">Loading assigned departures…</p></section>;

  return (
    <section className="page-shell staff-page">
      <Link className="staff-back-link" href="/staff"><span aria-hidden="true">←</span><span>{t('Back to dashboard')}</span></Link>
      <div className="staff-top">
        <div className="staff-top-copy"><span className="staff-live-badge"><i aria-hidden="true" /> {t('Live task list')}</span><h1>{t('Departure checklist')}</h1><p>{departure ? `${departure.tourTitle} · ${new Date(departure.startDate).toLocaleDateString()} · ${departure.meetingPoint}` : t('Tasks assigned to your tour departures.')}</p></div>
      </div>
      {error && <p role="alert">{error}</p>}
      {notice && <p role="status">{notice}</p>}
      {!departures.length ? (
        <div className="staff-card"><h2>No assigned departures</h2><p>Ask an administrator to assign you to a departure before viewing its tasks.</p></div>
      ) : (
        <>
          <label className="form-field" style={{ maxWidth: 520 }}>
            <span>{t('Tour departure')}</span>
            <select value={selectedId} onChange={(event) => setSelectedId(event.target.value)}>
              {departures.map((item) => <option key={item.id} value={item.id}>{item.tourTitle} · {new Date(item.startDate).toLocaleDateString()}</option>)}
            </select>
          </label>
          <div className="staff-card">
            <div className="staff-card-head"><div><div className="staff-eyebrow">{t('Pre-departure')}</div><h2>{t('Assigned tasks')}</h2></div><span className="checklist-pill">{localizeDigits(completed)}/{localizeDigits(items.length)} {t('complete')}</span></div>
            <div className="checklist-progress-wrap" aria-hidden="true"><div className="checklist-progress-track"><span style={{ width: `${progress}%` }} /></div><small>{localizeDigits(progress)}%</small></div>
            {loadingTasks ? <p role="status">Loading tasks…</p> : !items.length ? <p>{t('No tasks are assigned to this departure yet.')}</p> : (
              <div className="checklist-items field-list">
                {items.map((task) => (
                  <article className="checklist-edit-row" key={task.id}>
                    <div><strong>{task.title}</strong><p>{task.description}</p><small>{task.priority} · Due {new Date(task.dueAt).toLocaleString()}</small></div>
                    <label className="form-field">
                      <span>{t('Status')}</span>
                      <select value={task.status} disabled={busyId === task.id} onChange={(event) => void updateStatus(task, event.target.value as LiveTask['status'])}>
                        {(['Pending', 'InProgress', 'Completed'] as const).map((status) => <option key={status} value={status}>{status}</option>)}
                        {task.status === 'Blocked' && <option value="Blocked" disabled>Blocked</option>}
                      </select>
                    </label>
                  </article>
                ))}
              </div>
            )}
          </div>
        </>
      )}
    </section>
  );
}

export function FieldOverview({ checklistOnly = false }) {
  return USE_MOCK_API ? (
    <DemoFieldOverview checklistOnly={checklistOnly} />
  ) : (
    <LiveFieldOverview />
  );
}

function DemoFieldOverview({ checklistOnly = false }) {
  const { t, localizeDigits } = useLanguage();
  const [name, setName] = useState('Rafi');
  const [items, setItems] = useState<ChecklistTask[]>(DEFAULT_TASKS);
  const [newLabel, setNewLabel] = useState('');
  const [newCategory, setNewCategory] = useState('Logistics');
  const [editingId, setEditingId] = useState<string | null>(null);
  const [editLabel, setEditLabel] = useState('');
  const [editCategory, setEditCategory] = useState('Logistics');
  const [deletingId, setDeletingId] = useState<string | null>(null);
  const [feedback, setFeedback] = useState('');

  const tour = tours[0];
  const trip = tour.departures[0];
  const itemsKey = 'checklist-items-' + trip.id;
  const legacyKey = 'checklist-' + trip.id;

  useEffect(() => {
    setName(localStorage.getItem('staff-name') || 'Rafi');
    const savedItems = localStorage.getItem(itemsKey);
    if (savedItems) {
      try {
        const parsed = JSON.parse(savedItems) as ChecklistTask[];
        if (Array.isArray(parsed)) {
          setItems(parsed);
          return;
        }
      } catch {
        localStorage.removeItem(itemsKey);
      }
    }
    const legacyDone = localStorage.getItem(legacyKey);
    if (legacyDone) {
      try {
        const indices = JSON.parse(legacyDone) as number[];
        if (Array.isArray(indices)) {
          setItems(
            DEFAULT_TASKS.map((task, idx) => ({
              ...task,
              done: indices.includes(idx),
            })),
          );
        }
      } catch {
        localStorage.removeItem(legacyKey);
      }
    }
  }, [itemsKey, legacyKey]);

  function persist(next: ChecklistTask[]) {
    setItems(next);
    localStorage.setItem(itemsKey, JSON.stringify(next));
    const doneIndices = next
      .map((item, idx) => (item.done ? idx : -1))
      .filter((idx) => idx >= 0);
    localStorage.setItem(legacyKey, JSON.stringify(doneIndices));
  }

  function toggleTask(id: string) {
    const target = items.find((item) => item.id === id);
    const next = items.map((item) =>
      item.id === id ? { ...item, done: !item.done } : item,
    );
    persist(next);
    setDeletingId(null);
    if (target) {
      pushAdminNotification({
        category: 'Staff Activity',
        severity: !target.done ? 'success' : 'info',
        icon: '✓',
        title: `${name} ${!target.done ? 'completed' : 'reopened'} checklist task`,
        body: `"${target.label}" (${target.category}) on ${tour.title} was marked ${!target.done ? 'Done' : 'Pending'}.`,
        actor: `Staff · ${name}`,
        actionLabel: 'View tour operations →',
        actionHref: '/admin/tours',
      });
    }
  }

  function addTask(event: FormEvent) {
    event.preventDefault();
    const cleaned = newLabel.trim();
    if (!cleaned) return;
    const next: ChecklistTask[] = [
      ...items,
      {
        id: `task-${Date.now()}`,
        label: cleaned,
        category: newCategory,
        done: false,
      },
    ];
    persist(next);
    pushAdminNotification({
      category: 'Staff Activity',
      severity: 'info',
      icon: '✓',
      title: `${name} added a departure checklist task`,
      body: `Added "${cleaned}" under ${newCategory} for ${tour.title}.`,
      actor: `Staff · ${name}`,
      actionLabel: 'View tour operations →',
      actionHref: '/admin/tours',
    });
    setNewLabel('');
    setNewCategory('Logistics');
    setFeedback('Checklist task added.');
  }

  function startEdit(task: ChecklistTask) {
    setDeletingId(null);
    setEditingId(task.id);
    setEditLabel(task.label);
    setEditCategory(task.category);
  }

  function saveEdit(event: FormEvent, id: string) {
    event.preventDefault();
    const cleaned = editLabel.trim();
    if (!cleaned) return;
    const next = items.map((item) =>
      item.id === id
        ? { ...item, label: cleaned, category: editCategory }
        : item,
    );
    persist(next);
    setEditingId(null);
    setFeedback('Checklist task updated.');
  }

  function confirmDelete(id: string) {
    const next = items.filter((item) => item.id !== id);
    persist(next);
    setDeletingId(null);
    if (editingId === id) setEditingId(null);
    setFeedback('Checklist task removed.');
  }

  const completedCount = items.filter((item) => item.done).length;
  const totalTasks = items.length;
  const pendingCount = totalTasks - completedCount;
  const readinessPct = totalTasks
    ? Math.round((completedCount / totalTasks) * 100)
    : 0;
  const allReady = totalTasks > 0 && completedCount === totalTasks;

  const checklist = (
    <section className="staff-card checklist-card" id="checklist">
      <div className="staff-card-head">
        <div>
          <div className="staff-eyebrow">{t('Pre-departure')}</div>
          {!checklistOnly ? (
            <h2>{t('Departure checklist')}</h2>
          ) : (
            <h2>{t('Task list')}</h2>
          )}
        </div>
        <span className={`checklist-pill${allReady ? ' is-complete' : ''}`}>
          {allReady
            ? t('All ready ✓')
            : `${localizeDigits(completedCount)}/${localizeDigits(totalTasks)} ${t('complete')}`}
        </span>
      </div>

      <div className="checklist-progress-wrap" aria-hidden="true">
        <div className="checklist-progress-track">
          <span style={{ width: `${readinessPct}%` }} />
        </div>
        <small>{localizeDigits(readinessPct)}%</small>
      </div>

      <div className="checklist-items field-list">
        {items.length === 0 && (
          <div className="checklist-empty">
            {t('No checklist tasks yet. Add your first pre-departure task below.')}
          </div>
        )}
        {items.map((task) => {
          const isEditing = editingId === task.id;
          const isDeleting = deletingId === task.id;

          if (isEditing) {
            return (
              <form
                key={task.id}
                className="checklist-edit-row"
                onSubmit={(event) => saveEdit(event, task.id)}
                onKeyDown={(event) => {
                  if (event.key === 'Escape') setEditingId(null);
                }}
              >
                <div className="checklist-edit-header">
                  <span className="checklist-edit-kicker">
                    {t('Editing task')}
                  </span>
                </div>
                <div className="checklist-edit-fields">
                  <label className="checklist-edit-field">
                    <span>{t('Task title')}</span>
                    <input
                      type="text"
                      autoFocus
                      className="checklist-text-input"
                      aria-label={t('Edit task name')}
                      value={editLabel}
                      onChange={(event) => setEditLabel(event.target.value)}
                      required
                      placeholder={t('Enter task title')}
                    />
                  </label>
                  <div className="checklist-edit-field">
                    <span>{t('Category')}</span>
                    <div className="checklist-cat-select">
                      <StyledDropdown
                        label="Category"
                        value={editCategory}
                        options={CATEGORIES}
                        onChange={setEditCategory}
                      />
                    </div>
                  </div>
                </div>
                <div className="checklist-edit-btns">
                  <button
                    type="submit"
                    className="primary-button checklist-sm-btn"
                  >
                    {t('Save changes')}
                  </button>
                  <button
                    type="button"
                    className="soft-button checklist-sm-btn"
                    onClick={() => setEditingId(null)}
                  >
                    {t('Cancel')}
                  </button>
                </div>
              </form>
            );
          }

          return (
            <div
              key={task.id}
              className={`checklist-row${task.done ? ' is-done' : ''}`}
            >
              <label className="checklist-toggle-area">
                <input
                  type="checkbox"
                  checked={task.done}
                  onChange={() => toggleTask(task.id)}
                />
                <span className="checklist-row-copy">
                  <strong>{t(task.label)}</strong>
                  <small>{t(task.category)}</small>
                </span>
              </label>

              <div className="checklist-row-actions">
                {isDeleting ? (
                  <div className="checklist-delete-inline" role="alert">
                    <span>{t('Remove?')}</span>
                    <button
                      type="button"
                      className="red-button checklist-xs-btn"
                      onClick={() => confirmDelete(task.id)}
                    >
                      {t('Confirm')}
                    </button>
                    <button
                      type="button"
                      className="soft-button checklist-xs-btn"
                      onClick={() => setDeletingId(null)}
                    >
                      {t('Cancel')}
                    </button>
                  </div>
                ) : (
                  <>
                    <span
                      className={`checklist-row-badge${task.done ? ' is-done' : ''}`}
                    >
                      {task.done ? t('Done') : t('Pending')}
                    </span>
                    <button
                      type="button"
                      className="checklist-icon-btn"
                      aria-label={`${t('Edit')} ${t(task.label)}`}
                      onClick={() => startEdit(task)}
                    >
                      {t('Edit')}
                    </button>
                    <button
                      type="button"
                      className="checklist-icon-btn is-danger"
                      aria-label={`${t('Delete')} ${t(task.label)}`}
                      onClick={() => {
                        setEditingId(null);
                        setDeletingId(task.id);
                      }}
                    >
                      {t('Delete')}
                    </button>
                  </>
                )}
              </div>
            </div>
          );
        })}
      </div>

      <form className="checklist-add-form" onSubmit={addTask}>
        <div className="checklist-add-fields">
          <input
            className="checklist-text-input"
            aria-label={t('New checklist task')}
            value={newLabel}
            onChange={(event) => setNewLabel(event.target.value)}
            required
            placeholder={t('Add a task (e.g. Confirm emergency kit)')}
          />
          <div className="checklist-cat-select">
            <StyledDropdown
              label="Category"
              value={newCategory}
              options={CATEGORIES}
              onChange={setNewCategory}
            />
          </div>
          <button
            type="submit"
            className="primary-button checklist-add-btn"
          >
            {t('Add task')}
          </button>
        </div>
      </form>

      {feedback && (
        <p className="checklist-feedback" role="status">
          {t(feedback)}
        </p>
      )}
    </section>
  );

  if (checklistOnly) {
    return (
      <section className="field-detail checklist-page">
        <Link className="staff-back-link" href="/staff">
          <span className="staff-back-arrow" aria-hidden="true">
            ←
          </span>
          <span>{t('Back to dashboard')}</span>
        </Link>
        <div className="staff-top checklist-hero">
          <div className="staff-top-copy">
            <span className="staff-live-badge">
              <i aria-hidden="true" /> {t(tour.title)} ·{' '}
              {localizeDigits(trip.date)}
            </span>
            <h1>{t('Departure checklist')}</h1>
            <p>
              {t(
                'Track, add, update, or remove pre-departure tasks before check-in.',
              )}
            </p>
          </div>
          <div className="checklist-hero-stat">
            <strong>{localizeDigits(readinessPct)}%</strong>
            <span>
              {localizeDigits(completedCount)} {t('of')}{' '}
              {localizeDigits(totalTasks)} {t('complete')}
            </span>
          </div>
        </div>
        {checklist}
      </section>
    );
  }

  const kpis = [
    {
      label: 'Assigned travellers',
      value: guests.length,
      hint: 'Full departure roster',
      icon: '♧',
      tone: 'teal',
    },
    {
      label: 'Confirmed travellers',
      value: guests.length,
      hint: 'Verified bookings',
      icon: '✓',
      tone: 'mint',
    },
    {
      label: 'Available seats',
      value: trip.seatsLeft,
      hint: `Of ${trip.capacity} capacity`,
      icon: '◌',
      tone: 'sky',
    },
    {
      label: 'Pending tasks',
      value: pendingCount,
      hint: allReady ? 'Ready to depart' : 'Pre-departure items',
      icon: '✦',
      tone: pendingCount === 0 ? 'mint' : 'amber',
    },
  ];

  return (
    <section className="staff-shell">
      <div className="staff-top">
        <div className="staff-top-copy">
          <span className="staff-live-badge">
            <i aria-hidden="true" /> Active departure · {trip.date}
          </span>
          <h1>Welcome, {name}</h1>
          <p>
            {tour.title} · Meet at {trip.meetingPoint}
          </p>
        </div>
        <Link href="/staff/manifest" className="primary-button staff-hero-cta">
          Check in for departure →
        </Link>
      </div>

      <div className="field-summary">
        {kpis.map((item) => (
          <div key={item.label} className={`kpi-card kpi-${item.tone}`}>
            <div className="kpi-head">
              <span className="kpi-label">{item.label}</span>
              <span className="kpi-icon" aria-hidden="true">
                {item.icon}
              </span>
            </div>
            <b>{item.value}</b>
            <small>{item.hint}</small>
          </div>
        ))}
      </div>

      <div className="staff-grid">
        {checklist}

        <section className="staff-card route-card">
          <div className="staff-card-head">
            <div>
              <div className="staff-eyebrow">Field briefing</div>
              <h2>Today’s route</h2>
            </div>
            <span className="route-day-pill">{tour.itinerary[0].day}</span>
          </div>

          <div className="route-meetup-box">
            <span className="route-meetup-kicker">↗ Meeting point</span>
            <strong>{trip.meetingPoint}</strong>
            <small>
              {tour.title} · {trip.date} – {trip.endDate}
            </small>
          </div>

          <div className="route-brief-copy">
            <strong>{tour.itinerary[0].title}</strong>
            <p>{tour.itinerary[0].body}</p>
          </div>

          <div className="button-row">
            <Link className="soft-button staff-action" href="/staff/itinerary">
              Daily itinerary
            </Link>
            <Link className="red-button staff-action" href="/staff/incidents">
              Report an incident
            </Link>
          </div>
        </section>
      </div>
    </section>
  );
}
