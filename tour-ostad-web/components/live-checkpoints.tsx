'use client';

import { useEffect, useMemo, useState, type FormEvent } from 'react';
import { StyledDropdown } from '@/components/styled-dropdown';
import { apiFetch, type ApiError } from '@/lib/api-client';

type Mode = 'staff' | 'admin';
type Departure = { id: string; startDate: string; meetingPoint: string };
type Status = 'upcoming' | 'in_progress' | 'done';
type Checkpoint = {
  id: string;
  title: string;
  location: string;
  scheduledTime: string;
  dayNumber?: number;
  description?: string;
  updatedAt: string;
  status: Status;
};
type Feed = { checkpoints: Checkpoint[]; totals: Record<Status, number>; progress: number };
type EditValues = Pick<Checkpoint, 'title' | 'location' | 'scheduledTime' | 'status'>;

const STATUS_LABELS: Record<Status, string> = {
  upcoming: 'Upcoming',
  in_progress: 'In progress',
  done: 'Done',
};
const STATUS_OPTIONS = Object.values(STATUS_LABELS);
const LABEL_TO_STATUS: Record<string, Status> = {
  Upcoming: 'upcoming',
  'In progress': 'in_progress',
  Done: 'done',
};
const errorMessage = (error: unknown) => (error as ApiError)?.error?.message ?? 'Could not contact the server.';

export function LiveCheckpoints({ mode }: { mode: Mode }) {
  const [departures, setDepartures] = useState<Departure[]>([]);
  const [selected, setSelected] = useState('');
  const [error, setError] = useState('');
  const [loading, setLoading] = useState(true);

  useEffect(() => {
    const controller = new AbortController();
    async function load() {
      const all: Departure[] = [];
      for (let page = 1; ; page += 1) {
        const path = mode === 'admin'
          ? `/admin/departures?page=${page}&pageSize=50`
          : '/staff/my-departures';
        const batch = await apiFetch<Departure[]>(path, { signal: controller.signal });
        all.push(...batch);
        if (mode !== 'admin' || batch.length < 50) break;
      }
      setDepartures(all);
      setSelected(all[0]?.id ?? '');
    }
    load()
      .catch((cause: unknown) => {
        if (!controller.signal.aborted) setError(errorMessage(cause));
      })
      .finally(() => {
        if (!controller.signal.aborted) setLoading(false);
      });
    return () => controller.abort();
  }, [mode]);

  const selectedDeparture = useMemo(
    () => departures.find((departure) => departure.id === selected),
    [departures, selected],
  );

  if (error) return <p role="alert">{error}</p>;
  if (loading) return <p role="status">Loading departures…</p>;
  if (!departures.length) return <p>No departures available.</p>;

  return (
    <CheckpointFeed
      key={selected}
      mode={mode}
      departure={selectedDeparture ?? departures[0]}
      departures={departures}
      onDepartureChange={setSelected}
    />
  );
}

function CheckpointFeed({
  mode,
  departure,
  departures,
  onDepartureChange,
}: {
  mode: Mode;
  departure: Departure;
  departures: Departure[];
  onDepartureChange: (id: string) => void;
}) {
  const path = `${mode === 'admin' ? '/admin' : ''}/departures/${departure.id}/checkpoints`;
  const [feed, setFeed] = useState<Feed>();
  const [error, setError] = useState('');
  const [message, setMessage] = useState('');
  const [busy, setBusy] = useState(false);
  const [editingId, setEditingId] = useState<string | null>(null);
  const [editValues, setEditValues] = useState<EditValues>({
    title: '',
    location: '',
    scheduledTime: '',
    status: 'upcoming',
  });
  const [title, setTitle] = useState('');
  const [location, setLocation] = useState('');
  const [scheduledTime, setScheduledTime] = useState('');

  useEffect(() => {
    const controller = new AbortController();
    const load = () => apiFetch<Feed>(path, { signal: controller.signal })
      .then((data) => {
        setFeed(data);
        setError('');
      })
      .catch((cause: unknown) => {
        if (!controller.signal.aborted) setError(errorMessage(cause));
      });
    void load();
    const timer = mode === 'admin' ? window.setInterval(() => void load(), 15000) : undefined;
    return () => {
      controller.abort();
      if (timer !== undefined) window.clearInterval(timer);
    };
  }, [path, mode]);

  async function save(method: 'POST' | 'PATCH', data: Record<string, string>) {
    setBusy(true);
    setError('');
    setMessage('');
    try {
      await apiFetch(path, { method, body: JSON.stringify(data) });
      setFeed(await apiFetch<Feed>(path));
      setMessage(method === 'POST' ? 'Checkpoint added.' : 'Checkpoint updated.');
      return true;
    } catch (cause) {
      setError(errorMessage(cause));
      return false;
    } finally {
      setBusy(false);
    }
  }

  async function add(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    const added = await save('POST', { title, location, scheduledTime });
    if (added) {
      setTitle('');
      setLocation('');
      setScheduledTime('');
    }
  }

  function startEdit(item: Checkpoint) {
    setEditingId(item.id);
    setEditValues({
      title: item.title,
      location: item.location,
      scheduledTime: item.scheduledTime,
      status: item.status,
    });
  }

  async function saveEdit(event: FormEvent<HTMLFormElement>, id: string) {
    event.preventDefault();
    if (await save('PATCH', { id, ...editValues })) setEditingId(null);
  }

  const checkpoints = feed?.checkpoints ?? [];
  const completed = feed?.totals.done ?? 0;
  const departureLabel = `${departure.startDate.slice(0, 10)} · ${departure.meetingPoint} · ${departure.id.slice(-6)}`;

  return (
    <section className="checkpoint-manager" aria-busy={busy}>
      <div className="checkpoint-toolbar">
        <div className="checkpoint-tour-picker">
          <StyledDropdown
            label="Tour departure"
            value={departureLabel}
            options={departures.map((item) =>
              `${item.startDate.slice(0, 10)} · ${item.meetingPoint} · ${item.id.slice(-6)}`,
            )}
            onChange={(label) => {
              const next = departures.find((item) =>
                `${item.startDate.slice(0, 10)} · ${item.meetingPoint} · ${item.id.slice(-6)}` === label,
              );
              if (next) onDepartureChange(next.id);
            }}
          />
        </div>
        <div className="checkpoint-summary-card">
          <div className="checkpoint-summary-numbers">
            <strong>{completed}/{checkpoints.length}</strong>
            <span className="checkpoint-pct-pill">{feed?.progress ?? 0}%</span>
          </div>
          <span className="checkpoint-summary-label">checkpoints covered</span>
        </div>
      </div>

      <div className="checkpoint-heading">
        <div>
          <div className="eyebrow">{mode === 'admin' ? 'Live tour monitoring' : 'Staff journey updates'}</div>
          <h2>{departure.meetingPoint}</h2>
          <p>Departure {departure.startDate.slice(0, 10)} · Run {departure.id.slice(-6)}</p>
        </div>
        <span className={`checkpoint-overall-status${feed?.progress === 100 && checkpoints.length ? ' is-done' : ''}`}>
          <i aria-hidden="true" />
          {feed?.progress === 100 && checkpoints.length ? 'Complete' : 'In progress'}
        </span>
      </div>

      <div className="checkpoint-progress" aria-label={`Journey progress ${feed?.progress ?? 0}%`}>
        <span style={{ width: `${feed?.progress ?? 0}%` }} />
      </div>

      {error && <p role="alert">{error}</p>}
      {message && <p className="status admin-feedback" role="status">{message}</p>}
      {!feed ? (
        !error && <p role="status">Loading checkpoints…</p>
      ) : (
        <div className="checkpoint-list">
          {!checkpoints.length && <div className="empty-state">No checkpoints on this departure.</div>}
          {checkpoints.map((item) => item.id === editingId && mode === 'admin' ? (
            <article className={`checkpoint-item checkpoint-item-editing ${editValues.status}`} key={item.id}>
              <form className="checkpoint-edit-form" onSubmit={(event) => void saveEdit(event, item.id)}>
                <div className="checkpoint-edit-head">
                  <span className="staff-eyebrow">Editing checkpoint</span>
                  <strong>{item.title}</strong>
                </div>
                <div className="checkpoint-edit-grid">
                  <label className="form-field checkpoint-input-field">
                    <span>Checkpoint name</span>
                    <input value={editValues.title} maxLength={160} required placeholder="e.g. Hotel check-in"
                      onChange={(event) => setEditValues((current) => ({ ...current, title: event.target.value }))} />
                  </label>
                  <label className="form-field checkpoint-input-field">
                    <span>Location</span>
                    <input value={editValues.location} maxLength={160} required placeholder="e.g. Ruilui Para"
                      onChange={(event) => setEditValues((current) => ({ ...current, location: event.target.value }))} />
                  </label>
                  <label className="form-field checkpoint-input-field">
                    <span>Scheduled time</span>
                    <span className="checkpoint-time-box">
                      <span className="checkpoint-time-icon" aria-hidden="true">◷</span>
                      <input type="time" required value={editValues.scheduledTime}
                        onChange={(event) => setEditValues((current) => ({ ...current, scheduledTime: event.target.value }))} />
                    </span>
                  </label>
                  <div className="form-field checkpoint-input-field checkpoint-status-select">
                    <span>Status</span>
                    <StyledDropdown label="Status" value={STATUS_LABELS[editValues.status]} options={STATUS_OPTIONS}
                      onChange={(label) => setEditValues((current) => ({
                        ...current,
                        status: LABEL_TO_STATUS[label] ?? 'upcoming',
                      }))} />
                  </div>
                </div>
                <div className="checkpoint-edit-actions">
                  <button className="primary-button checkpoint-action-btn" type="submit" disabled={busy}>Save changes</button>
                  <button className="soft-button checkpoint-action-btn" type="button" disabled={busy}
                    onClick={() => setEditingId(null)}>Cancel</button>
                </div>
              </form>
            </article>
          ) : (
            <article className={`checkpoint-item ${item.status}`} key={item.id}>
              <div className="checkpoint-marker" aria-hidden="true">
                {item.status === 'done' ? '✓' : item.status === 'in_progress' ? '●' : '○'}
              </div>
              <div className="checkpoint-main">
                <h3>{item.title}</h3>
                {item.description && (
                  <p className="checkpoint-description">{item.description}</p>
                )}
                <div className="checkpoint-meta-row">
                  {item.dayNumber !== undefined && (
                    <span className="checkpoint-meta-chip">Day {item.dayNumber}</span>
                  )}
                  <span className="checkpoint-meta-chip">↗ {item.location}</span>
                  <span className="checkpoint-meta-chip">◷ {item.scheduledTime}</span>
                </div>
                <small className="checkpoint-updated">Last update: {new Date(item.updatedAt).toLocaleString()}</small>
              </div>
              <div className="checkpoint-actions">
                <div className="form-field checkpoint-input-field checkpoint-status-select">
                  <span>Update status</span>
                  <StyledDropdown label="Update status" value={STATUS_LABELS[item.status]} options={STATUS_OPTIONS}
                    onChange={(label) => {
                      const status = LABEL_TO_STATUS[label] ?? 'upcoming';
                      if (status !== item.status) void save('PATCH', { id: item.id, status });
                    }} />
                </div>
                {mode === 'admin' && (
                  <button type="button" className="checkpoint-util-btn" disabled={busy}
                    onClick={() => startEdit(item)}>Edit</button>
                )}
              </div>
            </article>
          ))}
        </div>
      )}

      <form className="checkpoint-add-form" onSubmit={(event) => void add(event)}>
        <div className="checkpoint-add-head">
          <h3>Add a checkpoint</h3>
          <p>
            Log an upcoming stop, transfer, or rest point for this departure.
            {' '}Selected departure: {departure.startDate.slice(0, 10)} · {departure.meetingPoint}
          </p>
        </div>
        <div className="checkpoint-add-grid">
          <label className="form-field checkpoint-input-field">
            <span>Checkpoint name</span>
            <input value={title} maxLength={160} required placeholder="e.g. Hotel check-in" onChange={(event) => setTitle(event.target.value)} />
          </label>
          <label className="form-field checkpoint-input-field">
            <span>Location</span>
            <input value={location} maxLength={160} required placeholder="e.g. Ruilui Para" onChange={(event) => setLocation(event.target.value)} />
          </label>
          <label className="form-field checkpoint-input-field">
            <span>Scheduled time</span>
            <span className="checkpoint-time-box">
              <span className="checkpoint-time-icon" aria-hidden="true">◷</span>
              <input type="time" value={scheduledTime} required onChange={(event) => setScheduledTime(event.target.value)} />
            </span>
          </label>
        </div>
        <div className="checkpoint-add-actions">
          <button className="primary-button checkpoint-add-btn" type="submit" disabled={busy}>
            Add checkpoint
          </button>
        </div>
      </form>
    </section>
  );
}
