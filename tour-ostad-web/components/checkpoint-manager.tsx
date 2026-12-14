'use client';

import { FormEvent, useEffect, useMemo, useState } from 'react';
import { StyledDropdown } from '@/components/styled-dropdown';
import { tours } from '@/lib/mock-data';
import { LiveCheckpoints } from './live-checkpoints';

type Checkpoint = { id: string; tourId: string; title: string; location: string; scheduledTime: string; status: 'upcoming' | 'in_progress' | 'done'; updatedAt: string };
type Mode = 'staff' | 'admin';
const STORAGE_KEY = 'tour-ostad-checkpoints';
const initialCheckpoints: Checkpoint[] = [
  { id: 'cp-1', tourId: 'pkg-sajek', title: 'Meet-up and departure', location: 'Dhanmondi, Dhaka', scheduledTime: '06:30', status: 'done', updatedAt: 'Today, 06:42' },
  { id: 'cp-2', tourId: 'pkg-sajek', title: 'Lunch stop', location: 'Comilla', scheduledTime: '13:00', status: 'in_progress', updatedAt: 'Today, 12:40' },
  { id: 'cp-3', tourId: 'pkg-sajek', title: 'Guesthouse check-in', location: 'Sajek', scheduledTime: '17:30', status: 'upcoming', updatedAt: 'Not started' },
  { id: 'cp-4', tourId: 'pkg-saint-martin', title: 'Ferry boarding', location: 'Teknaf', scheduledTime: '07:00', status: 'upcoming', updatedAt: 'Not started' }
];

export function CheckpointManager({ mode }: { mode: Mode }) {
  return process.env.NEXT_PUBLIC_USE_MOCK_API === 'false' ? <LiveCheckpoints mode={mode} /> : <DemoCheckpoints mode={mode} />;
}

function DemoCheckpoints({ mode }: { mode: Mode }) {
  const [selectedTour, setSelectedTour] = useState(tours[0].title);
  const [items, setItems] = useState<Checkpoint[]>(initialCheckpoints);
  const [title, setTitle] = useState('');
  const [location, setLocation] = useState('');
  const [scheduledTime, setScheduledTime] = useState('');
  const [message, setMessage] = useState('');

  useEffect(() => {
    const saved = window.localStorage.getItem(STORAGE_KEY);
    if (saved) {
      try { setItems(JSON.parse(saved) as Checkpoint[]); } catch { window.localStorage.removeItem(STORAGE_KEY); }
    }
  }, []);

  function persist(next: Checkpoint[]) { setItems(next); window.localStorage.setItem(STORAGE_KEY, JSON.stringify(next)); }
  function toggleStatus(id: string) {
    const next: Checkpoint[] = items.map((item) => item.id === id ? { ...item, status: item.status === 'done' ? 'upcoming' : 'done', updatedAt: item.status === 'done' ? 'Reopened just now' : 'Updated just now' } : item);
    persist(next); setMessage('Checkpoint status saved locally.');
  }
  function addCheckpoint(event: FormEvent) {
    event.preventDefault();
    if (!title.trim() || !location.trim()) return;
    const selectedTourId = tours.find((item) => item.title === selectedTour)?.id ?? tours[0].id;
    const next: Checkpoint[] = [...items, { id: `cp-${Date.now()}`, tourId: selectedTourId, title: title.trim(), location: location.trim(), scheduledTime: scheduledTime || 'Flexible', status: 'upcoming', updatedAt: 'Not started' }];
    persist(next); setTitle(''); setLocation(''); setScheduledTime(''); setMessage('New checkpoint added to this journey.');
  }
  const selectedTourId = tours.find((item) => item.title === selectedTour)?.id ?? tours[0].id;
  const visible = useMemo(() => items.filter((item) => item.tourId === selectedTourId), [items, selectedTourId]);
  const completed = visible.filter((item) => item.status === 'done').length;
  const tour = tours.find((item) => item.id === selectedTourId) ?? tours[0];
  return <section className={`checkpoint-manager ${mode === 'admin' ? 'admin-monitor' : ''}`}><div className="checkpoint-toolbar"><StyledDropdown label="Tour journey" value={selectedTour} onChange={setSelectedTour} options={tours.map((item) => item.title)} /><div className="checkpoint-summary"><strong>{completed}/{visible.length}</strong><span>checkpoints covered</span></div></div><div className="checkpoint-heading"><div><div className="eyebrow">{mode === 'admin' ? 'Live tour monitoring' : 'Staff journey updates'}</div><h2>{tour.title}</h2><p>{mode === 'admin' ? 'Monitor progress reported by the assigned staff team.' : 'Add stops as the journey evolves and keep the office updated.'}</p></div><span className={`status ${completed === visible.length && visible.length > 0 ? '' : 'warn'}`}>{completed === visible.length && visible.length > 0 ? 'On track' : 'In progress'}</span></div><div className="checkpoint-progress"><span style={{ width: `${visible.length ? (completed / visible.length) * 100 : 0}%` }} /></div><div className="checkpoint-list">{visible.length === 0 && <div className="empty-state">No checkpoints yet for this tour.</div>}{visible.map((item) => <article className={`checkpoint-item ${item.status}`} key={item.id}><div className="checkpoint-marker">{item.status === 'done' ? '✓' : item.status === 'in_progress' ? '•' : '○'}</div><div className="checkpoint-content"><div><h3>{item.title}</h3><p>{item.location} · {item.scheduledTime}</p></div><span className={`status ${item.status === 'in_progress' ? 'warn' : ''}`}>{item.status.replace('_', ' ')}</span><small>Last update: {item.updatedAt}</small></div>{mode === 'staff' && <button type="button" className={item.status === 'done' ? 'soft-button' : 'primary-button'} onClick={() => toggleStatus(item.id)}>{item.status === 'done' ? 'Reopen' : 'Mark done'}</button>}</article>)}</div>{mode === 'staff' ? <form className="checkpoint-add-form" onSubmit={addCheckpoint}><h3>Add a checkpoint</h3><div className="form-grid"><label className="form-field"><span>Checkpoint name</span><input value={title} onChange={(event) => setTitle(event.target.value)} required placeholder="e.g. Viewpoint stop" /></label><label className="form-field"><span>Location</span><input value={location} onChange={(event) => setLocation(event.target.value)} required placeholder="e.g. Ruilui Para" /></label><label className="form-field"><span>Scheduled time</span><input value={scheduledTime} onChange={(event) => setScheduledTime(event.target.value)} type="time" /></label></div><button className="primary-button" type="submit">Add checkpoint</button></form> : <p className="checkpoint-api-note">Admin monitoring reads the shared checkpoint resource. Backend target: `GET /api/v1/admin/departures/:departureId/checkpoints`.</p>}{message && <p className="status admin-feedback">{message}</p>}</section>;
}
