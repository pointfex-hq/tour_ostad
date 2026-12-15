'use client';

import { useEffect, useState, type FormEvent } from 'react';
import { apiFetch, type ApiError } from '@/lib/api-client';

type Mode = 'staff' | 'admin';
type Departure = { id: string; startDate: string; meetingPoint: string };
type Status = 'upcoming' | 'in_progress' | 'done';
type Checkpoint = { id: string; title: string; location: string; scheduledTime: string; updatedAt: string; status: Status };
type Feed = { checkpoints: Checkpoint[]; totals: Record<Status, number>; progress: number };
const message = (err: unknown) => (err as ApiError)?.error?.message ?? 'Could not contact the server.';

export function LiveCheckpoints({ mode }: { mode: Mode }) {
  const [departures, setDepartures] = useState<Departure[]>([]);
  const [selected, select] = useState('');
  const [error, setError] = useState('');
  const [loading, setLoading] = useState(true);
  useEffect(() => {
    const controller = new AbortController();
    async function load() {
      const all: Departure[] = [];
      for (let page = 1; ; page++) {
        const path = mode === 'admin' ? `/admin/departures?page=${page}&pageSize=50` : '/staff/my-departures';
        const batch = await apiFetch<Departure[]>(path, { signal: controller.signal });
        all.push(...batch);
        if (mode !== 'admin' || batch.length < 50) break;
      }
      setDepartures(all); select(all[0]?.id ?? '');
    }
    load().catch(err => { if (!controller.signal.aborted) setError(message(err)); })
      .finally(() => { if (!controller.signal.aborted) setLoading(false); });
    return () => controller.abort();
  }, [mode]);
  if (error) return <p role="alert">{error}</p>;
  if (loading || !departures.length) return <p>{loading ? 'Loading departures…' : 'No departures available.'}</p>;
  return <section><label>Departure <select value={selected} onChange={e => select(e.target.value)}>
    {departures.map(d => <option key={d.id} value={d.id}>{d.startDate.slice(0, 10)} · {d.meetingPoint} · {d.id.slice(-6)}</option>)}
  </select></label><CheckpointFeed key={selected} mode={mode} departure={selected} /></section>;
}

function CheckpointFeed({ mode, departure }: { mode: Mode; departure: string }) {
  const path = `${mode === 'admin' ? '/admin' : ''}/departures/${departure}/checkpoints`;
  const [feed, setFeed] = useState<Feed>();
  const [error, setError] = useState('');
  const [busy, setBusy] = useState(false);
  useEffect(() => {
    const controller = new AbortController();
    const load = () => apiFetch<Feed>(path, { signal: controller.signal }).then(data => { setFeed(data); setError(''); })
      .catch(err => { if (!controller.signal.aborted) setError(message(err)); });
    void load();
    const timer = mode === 'admin' ? window.setInterval(load, 15000) : undefined;
    return () => { controller.abort(); window.clearInterval(timer); };
  }, [path, mode]);
  async function save(method: string, data: object) {
    setBusy(true); setError('');
    try {
      await apiFetch(path, { method, body: JSON.stringify(data) });
      setFeed(await apiFetch<Feed>(path));
      return true;
    } catch (err) { setError(message(err)); return false; }
    finally { setBusy(false); }
  }
  async function add(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    const form = event.currentTarget;
    if (await save('POST', Object.fromEntries(new FormData(form)))) form.reset();
  }
  return <div aria-busy={busy}>{error && <p role="alert">{error}</p>}
    {feed ? <><p>{feed.totals.done}/{feed.checkpoints.length} complete ({feed.progress}%)</p>
      {!feed.checkpoints.length && <p>No checkpoints on this departure.</p>}
      {feed.checkpoints.map(item => <article key={item.id}><h3>{item.title}</h3>
        <p>{item.location} · {item.scheduledTime} · {item.status.replace('_', ' ')}</p>
        <small>Last update: {new Date(item.updatedAt).toLocaleString()}</small>
        {mode === 'staff' && <label>Status <select disabled={busy} value={item.status}
          onChange={e => void save('PATCH', { id: item.id, status: e.target.value })}>
          <option value="upcoming">Upcoming</option><option value="in_progress">In progress</option><option value="done">Done</option>
        </select></label>}</article>)}</> : !error && <p>Loading checkpoints…</p>}
    {mode === 'staff' && feed && <form onSubmit={add}><label>Checkpoint name <input name="title" required maxLength={160} /></label>
      <label>Location <input name="location" required maxLength={160} /></label>
      <label>Scheduled time <input name="scheduledTime" type="time" required /></label>
      <button disabled={busy}>Add checkpoint</button></form>}
  </div>;
}
