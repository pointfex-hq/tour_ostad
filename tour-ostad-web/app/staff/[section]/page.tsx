'use client';
import { useParams, notFound } from 'next/navigation';
import { useState, useEffect } from 'react';
import { tours } from '@/lib/mock-data';
import Link from 'next/link';
export default function FieldSection() {
  const { section } = useParams();
  const trip = tours[0];
  const [name, setName] = useState('Rafi');
  const [done, setDone] = useState<string[]>([]);
  useEffect(() => {
    setName(localStorage.getItem('staff-name') || 'Rafi');
    setDone(
      JSON.parse(
        localStorage.getItem('checklist-' + trip.departures[0].id) || '[0,1]',
      ),
    );
  }, [trip]);
  if (section === 'itinerary')
    return (
      <section>
        <h1>{trip.title}</h1>
        {trip.itinerary.map((day) => (
          <article className="panel" key={day.day}>
            <small>{day.day}</small>
            <h2>{day.title}</h2>
            <p>{day.body}</p>
          </article>
        ))}
      </section>
    );
  if (section === 'notifications')
    return (
      <section>
        <h1>Notifications</h1>
        <p className="panel">
          <Link href="/staff/checklist">
            {4 - done.length} departure tasks pending →
          </Link>
        </p>
        <p className="panel">
          {trip.departures[0].date} · Meet at {trip.departures[0].meetingPoint}
        </p>
      </section>
    );
  if (section === 'profile')
    return (
      <section>
        <h1>Staff profile</h1>
        <label className="form-field">
          Display name
          <input
            value={name}
            onChange={(e) => {
              setName(e.target.value);
              localStorage.setItem('staff-name', e.target.value);
            }}
          />
        </label>
        <p>Guide · {trip.title}</p>
      </section>
    );
  return notFound();
}
