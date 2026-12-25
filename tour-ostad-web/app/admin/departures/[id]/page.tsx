'use client';
import Link from 'next/link';
import { useParams, useSearchParams } from 'next/navigation';
import { Suspense, useEffect, useState } from 'react';
import { AdminShell } from '@/components/admin-shell';
import { dashboard, useAdminKey } from '../../dashboard-access';

type Departure = {
  id: string;
  title: string;
  date: string;
  travellers: number;
  status: string;
  image?: string;
};

function DepartureDetail() {
  const key = useAdminKey();
  const { id } = useParams<{ id: string }>();
  const months = useSearchParams().get('months') || '3';
  const [record, setRecord] = useState<Departure>();
  const [message, setMessage] = useState('Loading departure…');
  useEffect(() => {
    let active = true;
    setRecord(undefined);
    setMessage('Loading departure…');
    dashboard<{ departures: Departure[] }>(
      '/admin/dashboard?months=' + encodeURIComponent(months),
      key,
    )
      .then((summary) => {
        if (!active) return;
        const match = summary.departures?.find((item) => item.id === id);
        setRecord(match);
        if (!match)
          setMessage('Departure unavailable for this reporting period.');
      })
      .catch(() => {
        if (active) setMessage('Departure details could not be loaded.');
      });
    return () => {
      active = false;
    };
  }, [id, months, key]);
  return (
    <AdminShell title={record?.title || 'Departure details'}>
      <Link href="/admin">← Dashboard</Link>
      {record ? (
        <section className="panel">
          <h2>Departure summary</h2>
          <dl>
            <dt>Date</dt>
            <dd>{record.date}</dd>
            <dt>Travellers</dt>
            <dd>{record.travellers}</dd>
            <dt>Status</dt>
            <dd>{record.status}</dd>
          </dl>
        </section>
      ) : (
        <p role="status">{message}</p>
      )}
    </AdminShell>
  );
}
export default function DeparturePage() {
  return (
    <Suspense fallback={<p>Loading departure…</p>}>
      <DepartureDetail />
    </Suspense>
  );
}
