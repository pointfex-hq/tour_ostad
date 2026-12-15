'use client';
import { useEffect, useState, type FormEvent } from 'react';
import { AdminShell } from './admin-shell';
import { apiFetch, type ApiError } from '@/lib/api-client';

type Staff = { _id: string; employeeCode: string; role: string; status: string };
export function LiveStaff() {
  const [rows, setRows] = useState<Staff[]>();
  const [message, setMessage] = useState('');
  const [busy, setBusy] = useState(false);
  useEffect(() => {
    const ctrl = new AbortController();
    apiFetch<Staff[]>('/admin/staff', { signal: ctrl.signal }).then(setRows)
      .catch(err => { if (!ctrl.signal.aborted) setMessage(err.error?.message ?? 'Staff list unavailable.'); });
    return () => ctrl.abort();
  }, []);
  async function write(path: string, method: string, data: object) {
    setBusy(true);
    try {
      await apiFetch(path, { method, body: JSON.stringify(data) });
      setRows(await apiFetch<Staff[]>('/admin/staff')); setMessage('Saved.'); return true;
    } catch (err) { setMessage((err as ApiError)?.error?.message ?? 'Could not save.'); return false; }
    finally { setBusy(false); }
  }
  async function invite(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    const form = event.currentTarget;
    if (await write('/admin/staff', 'POST', Object.fromEntries(new FormData(form)))) form.reset();
  }
  return <AdminShell title="Staff and guides" subtitle="Manage staff invitations and operational access.">
    <p role="status">{message}</p><form onSubmit={invite}><h2>Invite staff</h2>
      {['name', 'email', 'mobile', 'employeeCode'].map(field => <label key={field}>{field}<input name={field} type={field === 'email' ? 'email' : 'text'} required /></label>)}
      <label>Role<select name="role"><option>Guide</option><option>Staff</option><option>TourManager</option></select></label>
      <button disabled={busy}>Send invitation</button></form>
    {!rows ? !message && <p>Loading staff…</p> : !rows.length ? <p>No staff profiles.</p> : rows.map(row => <div className="departure-row" key={row._id}>
      <span>{row.employeeCode} · {row.role} · {row.status}</span>
      {row.status === 'InvitationPending' ? <button disabled={busy} onClick={() => void write(`/admin/staff/${row._id}`, 'PATCH', { reissue: true })}>Reissue invite</button>
        : <button disabled={busy} onClick={() => void write(`/admin/staff/${row._id}`, 'PATCH', { status: row.status === 'Active' ? 'Disabled' : 'Active' })}>
          {row.status === 'Active' ? 'Deactivate' : 'Activate'}</button>}
    </div>)}
  </AdminShell>;
}
