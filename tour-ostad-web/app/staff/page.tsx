'use client';
import { useState, useEffect } from 'react';
import { guests } from './manifest/roster';
import Link from 'next/link';
import { tours } from '@/lib/mock-data';
import { CheckpointManager } from '@/components/checkpoint-manager';
const tasks = [
  'Vehicle confirmed',
  'Guesthouse called',
  'Welcome kits packed',
  'Weather checked',
];
export default function StaffPage() {
  const [name, setName] = useState('Rafi');
  const [done, setDone] = useState<number[]>([0, 1]);
  const tour = tours[0],
    trip = tour.departures[0];
  const key = 'checklist-' + trip.id;
  useEffect(() => {
    setName(localStorage.getItem('staff-name') || 'Rafi');
    const saved = localStorage.getItem(key);
    if (saved) setDone(JSON.parse(saved));
  }, [key]);
  function toggle(i: number) {
    const next = done.includes(i) ? done.filter((n) => n !== i) : [...done, i];
    localStorage.setItem(key, JSON.stringify(next));
    setDone(next);
  }
  return (
    <section className="staff-shell">
      <div className="staff-top">
        <div>
          <h1>Welcome, {name}</h1>
          <p>
            {tour.title} · {trip.date}
          </p>
        </div>
        <Link href="/staff/manifest" className="primary-button">
          Check in for departure
        </Link>
      </div>
      <div className="field-summary">
        {Object.entries({
          'Assigned travellers': guests.length,
          'Confirmed travellers': guests.length,
          'Available seats': trip.seatsLeft,
          'Pending tasks': tasks.length - done.length,
        }).map(([label, value]) => (
          <div key={label}>
            {label}
            <b>{value}</b>
          </div>
        ))}
      </div>
      <div className="staff-grid">
        <section className="staff-card field-list" id="checklist">
          <h2>Departure checklist</h2>
          {tasks.map((task, i) => (
            <label key={task}>
              <input
                type="checkbox"
                checked={done.includes(i)}
                onChange={() => toggle(i)}
              />
              {task}
            </label>
          ))}
        </section>
        <section className="staff-card">
          <h2>Today’s route</h2>
          <p>{trip.meetingPoint}</p>
          <p>{tour.itinerary[0].body}</p>
          <Link className="soft-button staff-action" href="/staff/itinerary">
            Daily itinerary
          </Link>
          <Link className="red-button staff-action" href="/staff/incidents">
            Report an incident
          </Link>
        </section>
      </div>
      <CheckpointManager mode="staff" />
    </section>
  );
}
