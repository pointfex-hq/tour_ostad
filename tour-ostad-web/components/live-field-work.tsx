'use client';
import { useEffect, useState, type FormEvent } from 'react';
import { apiFetch, type ApiError } from '@/lib/api-client';

type Person = { _id: string; name: string; type: string; arrivalStatus: string };
type Departure = { id: string; startDate: string; meetingPoint: string };
type Stop = { id: string; title: string };
const message = (error: unknown) => (error as ApiError)?.error?.message ?? 'Unable to contact the server.';

export function FieldWork({ mode }: { mode: 'manifest' | 'incidents' }) {
  const [list, setList] = useState<Departure[]>();
  const [selected, setSelected] = useState('');
  const [error, setError] = useState('');
  useEffect(() => {
    const controller = new AbortController();
    apiFetch<Departure[]>('/staff/my-departures', { signal: controller.signal }).then(rows => {
      setList(rows); setSelected(rows[0]?.id ?? '');
    }).catch(err => { if (!controller.signal.aborted) setError(message(err)); });
    return () => controller.abort();
  }, []);
  return <section className="page-shell"><h1>{mode === 'manifest' ? 'Departure manifest' : 'Report an incident'}</h1>
    {error ? <p role="alert">{error}</p> : !list ? <p>Loading assignments…</p> : !list.length ? <p>No assigned departures.</p> :
      <><label>Departure <select value={selected} onChange={event => setSelected(event.target.value)}>
        {list.map(row => <option key={row.id} value={row.id}>{row.startDate.slice(0, 10)} · {row.meetingPoint}</option>)}
      </select></label>{mode === 'manifest' ? <RollCall key={selected} departure={selected} /> : <Incident key={selected} departure={selected} />}</>}
  </section>;
}

function RollCall({ departure }: { departure: string }) {
  const [people, setPeople] = useState<Person[]>();
  const [stops, setStops] = useState<Stop[]>([]);
  const [stop, select] = useState('');
  const [status, setStatus] = useState('');
  const [busy, setBusy] = useState(false);
  const base = `/departures/${departure}`;
  useEffect(() => {
    const ctrl = new AbortController();
    Promise.all([apiFetch<Person[]>(base + '/manifest', { signal: ctrl.signal }),
      apiFetch<{ checkpoints: Stop[] }>(base + '/checkpoints', { signal: ctrl.signal })]).then(([rows, feed]) => {
      setPeople(rows); setStops(feed.checkpoints); select(feed.checkpoints[0]?.id ?? '');
    }).catch(err => { if (!ctrl.signal.aborted) setStatus(message(err)); });
    return () => ctrl.abort();
  }, [base]);
  async function mark(person: Person, value: string) {
    setBusy(true);
    try {
      await apiFetch(base + '/attendance', { method: 'POST', idempotencyKey: crypto.randomUUID(),
        body: JSON.stringify({ checkpointId: stop, entries: [{ participantId: person._id, status: value }] }) });
      setPeople(rows => rows?.map(row => row._id === person._id ? { ...row, arrivalStatus: value } : row)); setStatus('Attendance saved.');
    } catch (err) { setStatus(message(err)); }
    finally { setBusy(false); }
  }
  return <div><p role="status">{status}</p>{!people ? !status && 'Loading manifest…' : !people.length ? 'No confirmed participants.' :
    <><label>Checkpoint <select value={stop} onChange={e => select(e.target.value)}>{stops.map(s => <option value={s.id} key={s.id}>{s.title}</option>)}</select></label>
      {!stop && <p>Add a departure checkpoint before taking attendance.</p>}
      {people.map(person => <div className="departure-row" key={person._id}><span>{person.name} · {person.type} · {person.arrivalStatus}</span>
        {['Present', 'Absent'].map(value => <button key={value} disabled={busy || !stop} onClick={() => void mark(person, value)}>{value}</button>)}</div>)}</>}</div>;
}

function Incident({ departure }: { departure: string }) {
  const [status, setStatus] = useState('');
  const [busy, setBusy] = useState(false);
  async function submit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault(); setBusy(true);
    const form = event.currentTarget;
    const { mediaId, ...fields } = Object.fromEntries(new FormData(form));
    try {
      const result = await apiFetch<{ id: string }>('/incidents', { method: 'POST',
        body: JSON.stringify({ ...fields, departureId: departure, mediaIds: mediaId ? [mediaId] : [] }) });
      setStatus(`Incident recorded: ${result.id}`); form.reset();
    } catch (err) { setStatus(message(err)); }
    finally { setBusy(false); }
  }
  return <form onSubmit={submit}><label><span>Category</span><input name="category" required placeholder="e.g. Vehicle issue" /></label>
    <label><span>Severity</span><select name="severity"><option>Normal</option><option>High</option><option>Critical</option></select></label>
    <label><span>Description</span><textarea name="description" minLength={3} required placeholder="Describe what happened and where." /></label>
    <label><span>Approved private image ID (optional)</span><input name="mediaId" placeholder="Enter an approved image ID, if available" /></label>
    <button disabled={busy}>Submit report</button><p role="status">{status}</p></form>;
}
