'use client';

import { FieldWork } from '@/components/live-field-work';
import { useState, type FormEvent } from 'react';
import { StyledDropdown } from '@/components/styled-dropdown';

export default function StaffIncidentsPage() {
  return process.env.NEXT_PUBLIC_USE_MOCK_API === 'false' ? <FieldWork mode="incidents" /> : <WorkspaceKeyReports />;
}

// Sifat's workspace-key flow (origin/dev): kept for mock/demo mode.
// Live mode uses FieldWork with per-user verified sessions (rh-backend).
function WorkspaceKeyReports() {
  const [severity, setSeverity] = useState('Normal'),
    [message, setMessage] = useState(''),
    [busy, setBusy] = useState(false);
  const [reports, setReports] = useState<
    { _id: string; title: string; status: string; updatedAt: string }[]
  >([]);
  async function send(form: HTMLFormElement, save: boolean) {
    setBusy(true);
    const data = new FormData(form);
    const headers = { Authorization: 'Bearer ' + data.get('access') };
    data.delete('access');
    data.set('severity', severity);
    try {
      const response = await fetch('/api/v1/staff/incidents', {
        method: save ? 'POST' : 'GET',
        headers,
        body: save ? data : undefined,
      });
      const result = await response.json();
      if (!response.ok) {
        setMessage(result.error.message);
        return;
      }
      setReports(result.data);
      setMessage(save ? 'Report submitted.' : 'Reports refreshed.');
      if (save) {
        for (const key of ['title', 'details', 'photo'])
          (form.elements.namedItem(key) as HTMLInputElement).value = '';
      }
    } catch {
      setMessage('Could not reach the team. Please retry.');
    } finally {
      setBusy(false);
    }
  }
  return (
    <section className="staff-page">
      <h1>Incident reports</h1>
      <form
        className="account-card"
        onSubmit={(e: FormEvent<HTMLFormElement>) => {
          e.preventDefault();
          send(e.currentTarget, true);
        }}
      >
        <label className="form-field">
          Staff access key
          <input type="password" required name="access" />
        </label>
        <label className="form-field">
          Incident title
          <input required name="title" />
        </label>
        <StyledDropdown
          label="Severity"
          value={severity}
          onChange={setSeverity}
          options={['Normal', 'High', 'Critical']}
        />
        <label className="form-field">
          Details
          <textarea required name="details" rows={4} />
        </label>
        <label>
          Photo (JPEG or PNG, up to 3 MB)
          <input type="file" name="photo" accept="image/jpeg,image/png" />
        </label>
        <button className="red-button" disabled={busy}>
          Submit incident report
        </button>
        <button
          type="button"
          disabled={busy}
          onClick={(e) => send(e.currentTarget.form!, false)}
        >
          Refresh status
        </button>
        <p role="status">{message}</p>
      </form>
      {reports.map((r) => (
        <article className="panel" key={r._id}>
          {r.title} · {r.status} · {new Date(r.updatedAt).toLocaleString()}
        </article>
      ))}
    </section>
  );
}
