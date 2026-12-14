'use client';
import { useEffect, useState, type FormEvent } from 'react';
import { apiFetch, type ApiError } from '@/lib/api-client';
import { AdminShell } from './admin-shell';
import { CheckpointManager } from './checkpoint-manager';

type Draft = { id: string; title: string; destination: string; status: string; departureId?: string };
export function LivePackageManager() {
  const [drafts, setDrafts] = useState<Draft[]>([]);
  const [message, setMessage] = useState('Loading packages…');
  const [busy, setBusy] = useState(false);
  useEffect(() => {
    const controller = new AbortController();
    apiFetch<Draft[]>('/admin/packages', { signal: controller.signal }).then(rows => { setDrafts(rows); setMessage(''); })
      .catch(err => { if (!controller.signal.aborted) setMessage(err.error?.message ?? 'Could not load packages.'); });
    return () => controller.abort();
  }, []);
  async function submit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    const form = event.currentTarget;
    const values = new FormData(form);
    const field = (name: string) => String(values.get(name) ?? '').trim();
    setBusy(true);
    try {
      const result = await apiFetch<Draft>('/admin/packages', { method: 'POST', body: JSON.stringify({
        title: field('title'), slug: field('slug'), destination: field('destination'), description: field('description'),
        difficulty: field('difficulty'), startingPrice: Number(field('startingPrice')), durationDays: Number(field('durationDays')),
        coverMediaId: field('cover') || null, galleryMediaIds: field('gallery').split(',').map(v => v.trim()).filter(Boolean),
        departure: { startDate: field('departureDate'), endDate: field('endDate'), meetingPoint: field('meetingPoint'),
          capacity: Number(field('capacity')), prices: { adult: Number(field('adultPrice')), child: Number(field('childPrice')), infant: Number(field('infantPrice')) } },
      }) });
      setDrafts(old => [result, ...old]); form.reset(); setMessage(`Draft saved; departure ${result.departureId}.`);
    } catch (err) { setMessage((err as ApiError)?.error?.message ?? 'Could not save package.'); }
    finally { setBusy(false); }
  }
  return <AdminShell title="Tours and departures" subtitle="Manage packages and departure capacity.">
    <form className="panel admin-form" onSubmit={submit}><h2>Create a tour package and departure</h2>
      <div className="form-grid">{[['title', 'Title'], ['slug', 'URL slug'], ['destination', 'Destination'], ['meetingPoint', 'Meeting point']].map(([name, label]) =>
        <label key={name}>{label}<input name={name} required /></label>)}
        <label>Description<textarea name="description" minLength={20} required /></label>
        <label>Difficulty<select name="difficulty"><option>easy</option><option>moderate</option><option>challenging</option></select></label>
        {[['durationDays', 'Duration (days)', 1], ['capacity', 'Seat capacity', 1], ['startingPrice', 'Starting price (BDT)', 0],
          ['adultPrice', 'Adult price', 0], ['childPrice', 'Child price', 0], ['infantPrice', 'Infant price', 0]].map(([name, label, min]) =>
          <label key={name}>{label}<input name={String(name)} type="number" min={min} step={1} required /></label>)}
        <label>Start date<input name="departureDate" type="date" required /></label><label>End date<input name="endDate" type="date" required /></label>
        <label>Approved cover media ID<input name="cover" /></label><label>Approved gallery media IDs (comma separated)<input name="gallery" /></label>
      </div><button disabled={busy}>Save package draft</button></form>
    <p role="status">{message}</p><ul>{drafts.map(row => <li key={row.id}>{row.title} · {row.destination} · {row.status}</li>)}</ul>
    <CheckpointManager mode="admin" />
  </AdminShell>;
}
