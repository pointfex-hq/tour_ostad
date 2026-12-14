'use client';
import { StyledDropdown } from '@/components/styled-dropdown';
import './analytics.css';
import Link from 'next/link';
import { useEffect, useState } from 'react';
import { AdminShell } from '@/components/admin-shell';
import { dashboard, useAdminKey } from './dashboard-access';
type Item = {
  _id: string;
  title: string;
  details?: string;
  severity?: string;
  priority?: string;
};

type Summary = {
  incidents: Item[];
  tasks: Item[];
  drafts: number;
  bookings: number;
  revenue: number;
  openIncidents: number;
  trends?: Record<string, number>;
  paymentReviews: number;
  series: { label: string; count: number }[];
  departures: {
    id: string;
    title: string;
    image: string;
    date: string;
    travellers: number;
    status: string;
  }[];
};
export default function AdminPage() {
  const key = useAdminKey();
  const [version, refresh] = useState(0);
  async function resolve(id: string, kind: string) {
    try {
      await dashboard('/admin/dashboard', key, {
        method: 'PATCH',
        body: JSON.stringify({ id, kind }),
      });
      refresh((v) => v + 1);
    } catch {
      setError(true);
    }
  }
  const [months, setMonths] = useState('3');
  const [summary, setSummary] = useState<Summary | null>(null);
  const [error, setError] = useState(false);
  useEffect(() => {
    let active = true;
    setSummary(null);
    setError(false);
    if (!key) return;
    dashboard<Summary>('/admin/dashboard?months=' + months, key)
      .then((data) => {
        if (!Array.isArray(data.series) || !Array.isArray(data.departures))
          throw Error();
        if (active) setSummary(data);
      })
      .catch(() => {
        if (active) setError(true);
      });
    return () => {
      active = false;
    };
  }, [months, key, version]);
  const series = summary?.series || [];
  const max = Math.max(1, ...series.map((point) => point.count));
  const points = series.map((point, i) => [
    15 + (270 * i) / Math.max(1, series.length - 1),
    95 - (80 * point.count) / max,
  ]);
  return (
    <AdminShell
      title="Welcome back"
      subtitle="Bookings, revenue and departures"
    >
      {!key && <p>Open Analytics access to load your reports.</p>}
      <a className="status warn" href="#attention">
        Notifications ·{' '}
        {summary
          ? summary.paymentReviews +
            summary.openIncidents +
            summary.tasks.length +
            summary.drafts
          : '—'}
      </a>
      <div className="analytics-range">
        <StyledDropdown
          label="Reporting period (months)"
          name="months"
          options={['1', '3', '6', '12']}
          value={months}
          onChange={setMonths}
        />
      </div>
      {error && <p role="status">Analytics are currently unavailable.</p>}
      <div className="metric-grid">
        {Object.entries({
          Bookings: summary?.bookings,
          'Revenue (BDT)': summary?.revenue,
          Departures: summary?.departures.length,
          'Open incidents': summary?.openIncidents,
        }).map(([label, value], i) => (
          <div className="metric" key={label}>
            <span>
              <i aria-hidden="true">{['▤', '৳', '◷', '⚑'][i]}</i> {label}
            </span>
            <strong>{value?.toLocaleString() ?? '—'}</strong>
            {summary?.trends?.[label] !== undefined && (
              <small>{summary.trends[label]}% vs previous period</small>
            )}
          </div>
        ))}
      </div>
      <div className="dash-grid">
        <section className="panel">
          <h2>Monthly bookings</h2>
          {series.length ? (
            <>
              <svg viewBox="0 0 300 110" role="img" aria-label="Booking trend">
                <polyline
                  fill="none"
                  stroke="var(--teal)"
                  strokeWidth="3"
                  points={points.map((p) => p.join(',')).join(' ')}
                />
                {points.map(([x, y], i) => (
                  <circle key={i} cx={x} cy={y} r="4" fill="var(--teal)">
                    <title>
                      {series[i].label}: {series[i].count}
                    </title>
                  </circle>
                ))}
              </svg>
              <p>{series.map((p) => p.label + ' · ' + p.count).join(' / ')}</p>
            </>
          ) : (
            <p>No booking figures available for this period.</p>
          )}
        </section>
        <section className="panel" id="attention">
          <h2>Needs your attention</h2>
          <p>
            <Link href="/admin/bookings">
              Payment reviews · {summary?.paymentReviews} →
            </Link>
          </p>
          <p>
            <Link href="/admin/tours">Draft tours · {summary?.drafts} →</Link>
          </p>
          <details>
            <summary>View all incidents and priority tasks</summary>
            {(['incidents', 'tasks'] as const).map((kind) => (
              <section key={kind}>
                <h3>{kind}</h3>
                {summary?.[kind].map((item) => (
                  <article key={item._id}>
                    <span className="status warn">
                      {item.priority || item.severity}
                    </span>
                    <h4>{item.title}</h4>
                    <p>{item.details}</p>
                    <button
                      className="soft-button"
                      onClick={() => resolve(item._id, kind)}
                    >
                      {kind === 'tasks' ? 'Complete' : 'Resolve'}
                    </button>
                  </article>
                ))}
              </section>
            ))}
          </details>
        </section>
      </div>
      <section className="panel">
        <h2>Upcoming departures</h2>
        {summary?.departures.map((d) => (
          <Link
            className="departure-row"
            key={d.id}
            href={`/admin/departures/${encodeURIComponent(d.id)}?months=${months}`}
          >
            <img width="60" height="48" alt="" src={d.image} />
            <span>
              {d.title} · {d.date}
            </span>
            <span>
              {d.travellers} travellers · <b className="status">{d.status}</b>
            </span>
          </Link>
        ))}
        <Link href="/admin/tours">View all departures</Link>
      </section>
    </AdminShell>
  );
}
