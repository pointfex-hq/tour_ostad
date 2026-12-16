'use client';

import { useEffect, useMemo, useState, type FormEvent } from 'react';
import { AdminShell, AdminTable } from './admin-shell';
import { StyledDropdown } from './styled-dropdown';
import { apiFetch, type ApiError } from '@/lib/api-client';

type Staff = {
  _id: string;
  employeeCode: string;
  role: 'TourManager' | 'Guide' | 'Staff';
  status: 'InvitationPending' | 'Active' | 'OnLeave' | 'Disabled';
  name: string;
  email: string;
  mobile: string;
  accountStatus: string;
  joinedAt: string | null;
  lastLoginAt: string | null;
};

const ROLES: Staff['role'][] = ['TourManager', 'Guide', 'Staff'];
const STATUSES: Staff['status'][] = ['Active', 'OnLeave', 'Disabled'];

function roleLabel(role: Staff['role']) {
  return role === 'TourManager' ? 'Tour manager' : role;
}

function statusLabel(status: Staff['status']) {
  if (status === 'InvitationPending') return 'Invited';
  if (status === 'OnLeave') return 'On leave';
  if (status === 'Disabled') return 'Suspended';
  return status;
}

function statusClass(status: Staff['status']) {
  if (status === 'Active') return 'is-active';
  if (status === 'InvitationPending' || status === 'OnLeave') return 'is-amber';
  return 'is-suspended';
}

export function LiveStaff() {
  const [rows, setRows] = useState<Staff[]>([]);
  const [loading, setLoading] = useState(true);
  const [message, setMessage] = useState('');
  const [messageIsError, setMessageIsError] = useState(false);
  const [busy, setBusy] = useState(false);
  const [query, setQuery] = useState('');
  const [showInvite, setShowInvite] = useState(false);
  const [managingId, setManagingId] = useState<string | null>(null);
  const [deletingStaff, setDeletingStaff] = useState<Staff | null>(null);
  const [name, setName] = useState('');
  const [email, setEmail] = useState('');
  const [mobile, setMobile] = useState('');
  const [employeeCode, setEmployeeCode] = useState('');
  const [role, setRole] = useState<Staff['role']>('Guide');
  const [restoreExistingAccess, setRestoreExistingAccess] = useState(false);

  async function load() {
    setLoading(true);
    try {
      setRows(await apiFetch<Staff[]>('/admin/staff', { forceLive: true }));
      return true;
    } catch (error) {
      setMessageIsError(true);
      setMessage((error as ApiError)?.error?.message ?? 'The staff directory could not be loaded.');
      return false;
    } finally {
      setLoading(false);
    }
  }

  useEffect(() => {
    void load();
  }, []);

  async function write(path: string, method: string, data: object) {
    setBusy(true);
    setMessage('');
    try {
      const result = await apiFetch<{
        existingAccount?: boolean;
        restoredAccount?: boolean;
        restoredProfile?: boolean;
        status?: string;
      }>(path, { method, body: JSON.stringify(data), forceLive: true });
      if (await load()) {
        setMessageIsError(false);
        if (method === 'POST' && path === '/admin/staff') {
          if (result.restoredAccount && result.status === 'Active') {
            setMessage('Disabled account restored and linked to staff. The existing password remains unchanged.');
          } else if (result.restoredAccount || result.restoredProfile) {
            setMessage('Staff access restored. A setup link was sent to the registered email address.');
          } else if (result.existingAccount && result.status === 'Active') {
            setMessage('Existing account linked to staff. They can sign in with their current password.');
          } else if (result.existingAccount) {
            setMessage('Existing account linked. A setup link was sent to its registered email address.');
          } else {
            setMessage('Staff invitation sent. They can activate their account using the setup link.');
          }
        } else {
          setMessage('Staff settings saved.');
        }
      }
      return true;
    } catch (error) {
      setMessageIsError(true);
      setMessage((error as ApiError)?.error?.message ?? 'Could not save staff settings.');
      return false;
    } finally {
      setBusy(false);
    }
  }

  async function invite(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    const saved = await write('/admin/staff', 'POST', {
      name,
      email,
      mobile,
      employeeCode,
      role,
      restoreExistingAccess,
    });
    if (saved) {
      setName('');
      setEmail('');
      setMobile('');
      setEmployeeCode('');
      setRole('Guide');
      setRestoreExistingAccess(false);
      setShowInvite(false);
    }
  }

  function openInvite() {
    setRestoreExistingAccess(false);
    setShowInvite(true);
  }

  function closeInvite() {
    setRestoreExistingAccess(false);
    setShowInvite(false);
  }

  async function deleteStaff() {
    if (!deletingStaff) return;
    const staffToDelete = deletingStaff;
    setBusy(true);
    setMessage('');
    try {
      await apiFetch(`/admin/staff/${staffToDelete._id}`, { method: 'DELETE', forceLive: true });
      setDeletingStaff(null);
      if (managingId === staffToDelete._id) setManagingId(null);
      if (await load()) {
        setMessageIsError(false);
        setMessage(`${staffToDelete.name} was removed from the active staff directory. Historical records are retained.`);
      }
    } catch (error) {
      setMessageIsError(true);
      setMessage((error as ApiError)?.error?.message ?? 'Could not delete this staff member.');
    } finally {
      setBusy(false);
    }
  }

  const visible = useMemo(() => {
    const needle = query.trim().toLowerCase();
    if (!needle) return rows;
    return rows.filter((row) =>
      [row.name, row.email, row.mobile, row.employeeCode, row.role, row.status]
        .join(' ')
        .toLowerCase()
        .includes(needle),
    );
  }, [query, rows]);

  const managing = rows.find((row) => row._id === managingId) ?? null;

  return (
    <AdminShell
      eyebrow="Field Team & Staff Panel Access"
      title="Staff & guides"
      subtitle="Invite staff, assign their role, resend setup links, and manage account access."
      heroAction={
        <button type="button" className="admin-hero-cta" onClick={openInvite}>
          + Add / Invite staff
        </button>
      }
    >
      {message && <p className={`admin-toast${messageIsError ? ' is-error' : ''}`} role={messageIsError ? 'alert' : 'status'}>
        {messageIsError ? '⚠ ' : '✓ '}{message}
      </p>}

      <div className="admin-kpi-grid">
        <div className="admin-kpi-card">
          <div className="admin-kpi-top"><span>Total staff team</span><span className="admin-kpi-icon tone-teal">◈</span></div>
          <strong>{rows.length}</strong><small>Staff & guides</small>
        </div>
        <div className="admin-kpi-card">
          <div className="admin-kpi-top"><span>Active</span><span className="admin-kpi-icon tone-mint">✓</span></div>
          <strong>{rows.filter((row) => row.status === 'Active').length}</strong><small>Staff workspace</small>
        </div>
        <div className="admin-kpi-card">
          <div className="admin-kpi-top"><span>Email invites</span><span className="admin-kpi-icon tone-amber">✉</span></div>
          <strong>{rows.filter((row) => row.status === 'InvitationPending').length}</strong><small>Pending setup</small>
        </div>
        <div className="admin-kpi-card">
          <div className="admin-kpi-top"><span>On leave / suspended</span><span className="admin-kpi-icon tone-sky">◇</span></div>
          <strong>{rows.filter((row) => row.status === 'OnLeave' || row.status === 'Disabled').length}</strong><small>Restricted access</small>
        </div>
      </div>

      {showInvite && (
        <div className="admin-modal-backdrop" role="presentation" onClick={(event) => {
          if (event.target === event.currentTarget) closeInvite();
        }}>
          <div className="admin-modal is-wide" role="dialog" aria-modal="true" aria-labelledby="staff-invite-title">
            <div className="admin-modal-header">
              <div>
                <span className="admin-hero-badge">New staff credential</span>
                <h3 id="staff-invite-title">Invite staff member</h3>
                <p>
                  A customer account can be linked using its exact registered email and mobile, even when it is not listed as staff.
                  For a new person, use an email and mobile not already registered. Admin accounts cannot be added as staff.
                </p>
              </div>
              <button type="button" className="admin-modal-close" aria-label="Close invite form" onClick={closeInvite}>×</button>
            </div>
            <form onSubmit={invite}>
              <div className="admin-modal-body">
                <div className="admin-form-grid">
                  <label className="admin-field"><span>Full name</span><input required value={name} onChange={(event) => setName(event.target.value)} placeholder="Nusrat Jahan" /></label>
                  <label className="admin-field"><span>Work email</span><input required type="email" value={email} onChange={(event) => setEmail(event.target.value)} placeholder="staff@tourostad.com" /></label>
                  <label className="admin-field"><span>Mobile number</span><input required value={mobile} onChange={(event) => setMobile(event.target.value)} placeholder="+8801XXXXXXXXX" /></label>
                  <label className="admin-field"><span>Employee code</span><input required value={employeeCode} onChange={(event) => setEmployeeCode(event.target.value)} placeholder="TO-STF-01" /></label>
                  <div className="admin-field admin-dropdown-field">
                    <span>Staff role</span>
                    <StyledDropdown label="Staff role" value={role} options={ROLES} onChange={(value) => setRole(value as Staff['role'])} />
                  </div>
                </div>
                <label className="admin-switch-row">
                  <span>
                    <strong>Restore previous staff access</strong>
                    <small>
                      Use only when re-adding a known former staff member. Disabled
                      accounts are re-enabled; blocked accounts still require a
                      separate unblock.
                    </small>
                  </span>
                  <input
                    className="admin-switch"
                    type="checkbox"
                    checked={restoreExistingAccess}
                    onChange={(event) => setRestoreExistingAccess(event.target.checked)}
                  />
                </label>
              </div>
              <div className="admin-modal-footer">
                <button type="button" className="soft-button" onClick={closeInvite}>Cancel</button>
                <button type="submit" className="primary-button" disabled={busy}>
                  {busy ? 'Saving...' : restoreExistingAccess ? 'Restore staff access' : 'Send invitation'}
                </button>
              </div>
            </form>
          </div>
        </div>
      )}

      <section className="admin-card">
        <div className="admin-toolbar">
          <div className="admin-search-wrap">
            <span className="admin-search-icon" aria-hidden="true">⌕</span>
            <input value={query} onChange={(event) => setQuery(event.target.value)} placeholder="Search name, email, mobile, code or role..." aria-label="Search staff" />
          </div>
          <button type="button" className="primary-button" onClick={openInvite}>+ Invite team member</button>
        </div>

        {loading ? (
          <p>Loading staff directory…</p>
        ) : (
          <AdminTable>
            <thead><tr><th>Staff member</th><th>Role</th><th>Employee code</th><th>Mobile</th><th>Status</th><th>Action</th></tr></thead>
            <tbody>
              {visible.map((row) => (
                <tr key={row._id}>
                  <td><b>{row.name}</b><small>{row.email}</small></td>
                  <td><b>{roleLabel(row.role)}</b></td>
                  <td><span className="admin-badge is-sky">{row.employeeCode}</span></td>
                  <td>{row.mobile}</td>
                  <td><span className={`admin-badge ${statusClass(row.status)}`}>{statusLabel(row.status)}</span></td>
                  <td>
                    <div style={{ display: 'flex', alignItems: 'center', gap: 12, flexWrap: 'wrap' }}>
                      {row.status === 'InvitationPending' ? (
                        <button type="button" className="text-link" disabled={busy} onClick={() => void write(`/admin/staff/${row._id}`, 'PATCH', { reissue: true })}>Reissue invite</button>
                      ) : (
                        <button type="button" className="text-link" onClick={() => setManagingId(row._id)}>Manage</button>
                      )}
                      <button
                        type="button"
                        className="staff-delete-action"
                        disabled={busy}
                        onClick={() => setDeletingStaff(row)}
                      >
                        Delete
                      </button>
                    </div>
                  </td>
                </tr>
              ))}
              {!visible.length && <tr><td colSpan={6}>No staff profiles match your search.</td></tr>}
            </tbody>
          </AdminTable>
        )}
      </section>

      {managing && (
        <div className="admin-modal-backdrop" role="presentation" onClick={(event) => {
          if (event.target === event.currentTarget) setManagingId(null);
        }}>
          <div className="admin-modal" role="dialog" aria-modal="true" aria-labelledby="manage-staff-title">
            <div className="admin-modal-header">
              <div><span className="admin-hero-badge">{managing.employeeCode} · {statusLabel(managing.status)}</span><h3 id="manage-staff-title">{managing.name}</h3><p>{managing.email}</p></div>
              <button type="button" className="admin-modal-close" aria-label="Close staff management" onClick={() => setManagingId(null)}>×</button>
            </div>
            <div className="admin-modal-body">
              <div className="admin-modal-section">
                <div className="admin-modal-section-title">Role & account access</div>
                <div className="admin-form-grid">
                  <div className="admin-field admin-dropdown-field">
                    <span>Role</span>
                    <StyledDropdown label="Role" value={managing.role} options={ROLES} onChange={(value) => void write(`/admin/staff/${managing._id}`, 'PATCH', { role: value })} />
                  </div>
                  <div className="admin-field admin-dropdown-field">
                    <span>Account status</span>
                    <StyledDropdown
                      label="Account status"
                      value={managing.status}
                      options={STATUSES}
                      onChange={(value) => void write(`/admin/staff/${managing._id}`, 'PATCH', { status: value })}
                    />
                  </div>
                </div>
              </div>
              {managing.lastLoginAt && <p>Last login: {new Date(managing.lastLoginAt).toLocaleString()}</p>}
              {managing.joinedAt && <p>Joined: {new Date(managing.joinedAt).toLocaleString()}</p>}
            </div>
            <div className="admin-modal-footer"><button type="button" className="soft-button" onClick={() => setManagingId(null)}>Close</button></div>
          </div>
        </div>
      )}

      {deletingStaff && (
        <div className="admin-modal-backdrop" role="presentation" onClick={(event) => {
          if (event.target === event.currentTarget && !busy) setDeletingStaff(null);
        }}>
          <div className="admin-modal" role="alertdialog" aria-modal="true" aria-labelledby="delete-staff-title">
            <div className="admin-modal-header">
              <div>
                <span className="admin-hero-badge">Remove staff access</span>
                <h3 id="delete-staff-title">Delete {deletingStaff.name}?</h3>
                <p>This hides the staff member and disables sign-in. Historical bookings and audit records are retained. Upcoming assignments must be reassigned first.</p>
              </div>
              <button type="button" className="admin-modal-close" aria-label="Close delete confirmation" disabled={busy} onClick={() => setDeletingStaff(null)}>×</button>
            </div>
            <div className="admin-modal-footer">
              <button type="button" className="soft-button" disabled={busy} onClick={() => setDeletingStaff(null)}>Keep staff member</button>
              <button type="button" className="red-button" disabled={busy} onClick={() => void deleteStaff()}>
                {busy ? 'Deleting…' : 'Confirm delete'}
              </button>
            </div>
          </div>
        </div>
      )}
    </AdminShell>
  );
}
