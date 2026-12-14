'use client';
import { useState } from 'react';
import { AdminShell } from '@/components/admin-shell';
import { stages } from '@/lib/custom-plan';
type Entry = Record<string, string> & { _id: string; status: string };
export default function Requests() {
  const [key, setKey] = useState(''),
    [rows, setRows] = useState<Entry[]>([]),
    [message, setMessage] = useState(''),
    [busy, setBusy] = useState(false);
  async function review(before = '', row?: Entry, status?: string) {
    setBusy(true);
    try {
      const response = await fetch(
        '/api/v1/admin/custom-tours?before=' + before,
        {
          headers: {
            Authorization: 'Bearer ' + key,
            'Content-Type': 'application/json',
          },
          method: row ? 'PATCH' : 'GET',
          body: row
            ? JSON.stringify({ id: row._id, previous: row.status, status })
            : undefined,
        },
      );
      const result = await response.json();
      if (!response.ok) {
        setMessage(result.error.message);
        return;
      }
      if (row && status) {
        setRows(
          rows.map((item) => (item === row ? { ...item, status } : item)),
        );
        setMessage('Status updated.');
      } else {
        setRows(before ? [...rows, ...result.data] : result.data);
        setMessage(result.data.length ? '' : 'No more requests.');
      }
    } catch {
      setMessage('Please retry.');
    } finally {
      setBusy(false);
    }
  }
  return (
    <AdminShell title="Custom requests">
      <form
        onSubmit={(e) => {
          e.preventDefault();
          review();
        }}
      >
        <label>
          Admin access key{' '}
          <input
            required
            type="password"
            value={key}
            onChange={(e) => {
              setKey(e.target.value);
              setRows([]);
            }}
          />
        </label>
        <button disabled={busy} className="primary-button">
          Load requests
        </button>
      </form>
      <p role="status">{message}</p>
      {rows.map((row) => (
        <details
          key={row._id}
          className="panel"
          style={{ overflowWrap: 'anywhere' }}
        >
          <summary>
            {row.name} · {row.destination} · {row.start} · {row.status}
          </summary>
          {Object.entries(row).map(([k, v]) => (
            <p key={k}>
              <b>{k}</b> {String(v)}
            </p>
          ))}
          <label>
            Request status{' '}
            <select
              disabled={busy}
              value={row.status}
              onChange={(e) => review('', row, e.target.value)}
            >
              {stages.map((s) => (
                <option key={s}>{s}</option>
              ))}
            </select>
          </label>
        </details>
      ))}
      {rows.length > 0 && rows.length % 50 === 0 && (
        <button disabled={busy} onClick={() => review(rows.at(-1)!._id)}>
          Load more
        </button>
      )}
    </AdminShell>
  );
}
