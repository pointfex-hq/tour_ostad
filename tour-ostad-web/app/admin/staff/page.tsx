'use client';

import { FormEvent, useEffect, useMemo, useState } from 'react';
import { AdminShell, AdminTable } from '@/components/admin-shell';
import { LiveStaff } from '@/components/live-staff';
import { USE_MOCK_API } from '@/lib/runtime-mode';
import { StyledDropdown } from '@/components/styled-dropdown';
import { useLanguage } from '@/components/language-provider';
import {
  DEFAULT_ADMIN_TOURS,
  DEFAULT_STAFF,
  pushAdminNotification,
  readStore,
  STORE_KEYS,
  writeStore,
  type AdminStaffMember,
  type AdminTourPackage,
} from '@/lib/admin-store';

const ROLES = [
  'Lead Field Guide',
  'Co-Guide',
  'Trip Coordinator',
  'Transport Marshal',
];
const CITIES = ['Dhaka', 'Chattogram', 'Sylhet', "Cox's Bazar"];
const STATUSES: AdminStaffMember['status'][] = [
  'On duty',
  'Active',
  'Invited',
  'On leave',
  'Suspended',
];

function generatePassword(name: string) {
  const prefix = (name.trim().split(/\s+/)[0] || 'Staff').slice(0, 5);
  const rand = Math.floor(1000 + Math.random() * 9000);
  return `${prefix}#TO${rand}`;
}

function generateTourCode(tourTitle: string) {
  const letters =
    tourTitle
      .replace(/[^A-Za-z]/g, '')
      .slice(0, 3)
      .toUpperCase() || 'TOU';
  const num = Math.floor(1000 + Math.random() * 9000);
  return `${letters}-${num}`;
}

function statusClass(status: AdminStaffMember['status']) {
  if (status === 'On duty' || status === 'Active') return 'is-active';
  if (status === 'Invited' || status === 'On leave') return 'is-amber';
  return 'is-suspended';
}

export default function AdminStaffPage() {
  return !USE_MOCK_API ? (
    <LiveStaff />
  ) : (
    <DemoAdminStaffPage />
  );
}

function DemoAdminStaffPage() {
  const { t, localizeDigits } = useLanguage();
  const [staff, setStaff] = useState<AdminStaffMember[]>(DEFAULT_STAFF);
  const [tours, setTours] = useState<AdminTourPackage[]>(DEFAULT_ADMIN_TOURS);
  const [query, setQuery] = useState('');
  const [showAdd, setShowAdd] = useState(false);
  const [managingId, setManagingId] = useState<string | null>(null);
  const [showPass, setShowPass] = useState(false);
  const [deletingId, setDeletingId] = useState<string | null>(null);
  const [toast, setToast] = useState('');

  // New staff form state
  const [newName, setNewName] = useState('');
  const [newRole, setNewRole] = useState(ROLES[0]);
  const [newEmail, setNewEmail] = useState('');
  const [newPhone, setNewPhone] = useState('');
  const [newCity, setNewCity] = useState(CITIES[0]);
  const [newTour, setNewTour] = useState(DEFAULT_ADMIN_TOURS[0].title);
  const [newPassword, setNewPassword] = useState('Guide#TO2026');
  const [newTourCode, setNewTourCode] = useState('SJK-2618');
  const [sendInviteEmail, setSendInviteEmail] = useState(true);

  useEffect(() => {
    setStaff(readStore(STORE_KEYS.staff, DEFAULT_STAFF));
    const loadedTours = readStore(STORE_KEYS.tours, DEFAULT_ADMIN_TOURS);
    setTours(loadedTours);
    if (loadedTours[0]) setNewTour(loadedTours[0].title);
  }, []);

  const tourOptions = useMemo(() => tours.map((t) => t.title), [tours]);

  const visible = useMemo(() => {
    const needle = query.trim().toLowerCase();
    if (!needle) return staff;
    return staff.filter((s) =>
      [s.name, s.role, s.email, s.staffCode, s.assignedTour, s.tourAccessCode, s.status]
        .join(' ')
        .toLowerCase()
        .includes(needle),
    );
  }, [staff, query]);

  function persist(next: AdminStaffMember[]) {
    setStaff(next);
    writeStore(STORE_KEYS.staff, next);
  }

  function handleCreateStaff(event: FormEvent) {
    event.preventDefault();
    const cleanedName = newName.trim();
    const cleanedEmail = newEmail.trim();
    if (!cleanedName || !cleanedEmail) return;

    const codeNum = String(staff.length + 16).padStart(2, '0');
    const created: AdminStaffMember = {
      id: `stf-${Date.now()}`,
      staffCode: `TO-STF-${codeNum}`,
      name: cleanedName,
      role: newRole,
      email: cleanedEmail,
      phone: newPhone.trim() || '+880 1700-000000',
      baseCity: newCity,
      assignedTour: newTour,
      tourAccessCode: newTourCode.trim() || generateTourCode(newTour),
      password: newPassword.trim() || generatePassword(cleanedName),
      status: sendInviteEmail ? 'Invited' : 'Active',
      languages: ['Bangla', 'English'],
      invitedAt: new Date().toLocaleDateString('en-GB', {
        day: '2-digit',
        month: 'short',
        year: 'numeric',
      }),
      lastLogin: sendInviteEmail ? 'Invitation dispatched' : 'Ready to sign in',
    };

    persist([created, ...staff]);
    pushAdminNotification({
      category: 'Staff Activity',
      severity: 'info',
      icon: '◈',
      title: `New staff ${sendInviteEmail ? 'invited' : 'added'}: ${created.name}`,
      body: `${created.role} assigned to ${created.assignedTour} with tour code ${created.tourAccessCode} (${created.email}).`,
      actor: 'Admin Staff Directory',
      actionLabel: 'Manage staff →',
      actionHref: '/admin/staff',
    });
    setShowAdd(false);
    setNewName('');
    setNewEmail('');
    setNewPhone('');
    setNewPassword(generatePassword('Guide'));
    setNewTourCode(generateTourCode(newTour));
    setToast(
      sendInviteEmail
        ? `Added ${created.name} (${created.staffCode}) and dispatched email invitation to ${created.email} with tour code ${created.tourAccessCode}.`
        : `Created staff account for ${created.name} (${created.staffCode}) with tour code ${created.tourAccessCode}.`,
    );
  }

  function updateMember(id: string, patch: Partial<AdminStaffMember>) {
    const next = staff.map((s) => (s.id === id ? { ...s, ...patch } : s));
    persist(next);
  }

  function removeMember(id: string) {
    const target = staff.find((s) => s.id === id);
    persist(staff.filter((s) => s.id !== id));
    setManagingId(null);
    setDeletingId(null);
    if (target) setToast(`Removed ${target.name} from staff workspace.`);
  }

  function copyText(label: string, text: string) {
    if (navigator.clipboard) {
      navigator.clipboard.writeText(text).catch(() => undefined);
    }
    setToast(`Copied ${label}: ${text}`);
  }

  const managingMember = managingId
    ? staff.find((s) => s.id === managingId) ?? null
    : null;

  useEffect(() => {
    if (!showAdd) return;
    const previousOverflow = document.body.style.overflow;
    const previousFocus =
      document.activeElement instanceof HTMLElement
        ? document.activeElement
        : null;
    const handleKeyDown = (event: KeyboardEvent) => {
      if (event.key === 'Escape') setShowAdd(false);
    };

    document.body.style.overflow = 'hidden';
    document.addEventListener('keydown', handleKeyDown);
    return () => {
      document.body.style.overflow = previousOverflow;
      document.removeEventListener('keydown', handleKeyDown);
      previousFocus?.focus();
    };
  }, [showAdd]);

  useEffect(() => {
    if (!managingMember) return;
    const prev = document.body.style.overflow;
    document.body.style.overflow = 'hidden';
    const onKey = (e: KeyboardEvent) => {
      if (e.key === 'Escape') setManagingId(null);
    };
    document.addEventListener('keydown', onKey);
    return () => {
      document.body.style.overflow = prev;
      document.removeEventListener('keydown', onKey);
    };
  }, [managingMember]);

  function openInviteForm() {
    setShowAdd(true);
    setToast('');
  }

  function closeInviteForm() {
    setShowAdd(false);
  }

  return (
    <AdminShell
      eyebrow="Field Team & Staff Panel Access"
      title="Staff & guides"
      subtitle="Add staff members, create staff panel passwords and tour access codes, invite guides via email, and manage active tour assignments."
      heroAction={
        <button
          type="button"
          className="admin-hero-cta"
          onClick={() => (showAdd ? closeInviteForm() : openInviteForm())}
        >
          {showAdd ? t('× Close invite form') : t('+ Add / Invite staff')}
        </button>
      }
    >
      <div className="admin-kpi-grid">
        <div className="admin-kpi-card">
          <div className="admin-kpi-top">
            <span>{t('Total staff team')}</span>
            <span className="admin-kpi-icon tone-teal">◈</span>
          </div>
          <strong>{localizeDigits(staff.length)}</strong>
          <small>{t('Staff & guides')}</small>
        </div>
        <div className="admin-kpi-card">
          <div className="admin-kpi-top">
            <span>{t('Active / On duty')}</span>
            <span className="admin-kpi-icon tone-mint">✓</span>
          </div>
          <strong>
            {localizeDigits(
              staff.filter((s) => s.status === 'On duty' || s.status === 'Active')
                .length,
            )}
          </strong>
          <small>{t('Staff workspace')}</small>
        </div>
        <div className="admin-kpi-card">
          <div className="admin-kpi-top">
            <span>{t('Email invites sent')}</span>
            <span className="admin-kpi-icon tone-amber">✉</span>
          </div>
          <strong>
            {localizeDigits(staff.filter((s) => s.status === 'Invited').length)}
          </strong>
          <small>{t('Invited')}</small>
        </div>
        <div className="admin-kpi-card">
          <div className="admin-kpi-top">
            <span>{t('Tours covered')}</span>
            <span className="admin-kpi-icon tone-sky">✦</span>
          </div>
          <strong>
            {localizeDigits(new Set(staff.map((s) => s.assignedTour)).size)}
          </strong>
          <small>{t('Active departures')}</small>
        </div>
      </div>

      {toast && (
        <p className="admin-toast" role="status">
          ✓ {toast}
        </p>
      )}

      {showAdd && (
        <div
          className="admin-modal-backdrop"
          role="presentation"
          onClick={(event) => {
            if (event.target === event.currentTarget) closeInviteForm();
          }}
        >
          <div
            className="admin-modal is-wide staff-invite-modal"
            role="dialog"
            aria-modal="true"
            aria-labelledby="staff-invite-title"
          >
            <div className="admin-modal-header">
              <div>
                <span className="admin-hero-badge">New staff credential</span>
                <h3 id="staff-invite-title">
                  Add staff member &amp; send email invitation
                </h3>
                <p>
                  Create a staff panel password and tour access code, then invite
                  them directly via email.
                </p>
              </div>
              <button
                type="button"
                className="admin-modal-close"
                aria-label="Close invite form"
                onClick={closeInviteForm}
              >
                ×
              </button>
            </div>

            <form
              className="staff-invite-form admin-form"
              onSubmit={handleCreateStaff}
            >
              <div className="admin-modal-body staff-invite-body">
                <div className="admin-form-grid">
                  <label className="admin-field">
                    <span>Full name</span>
                    <input
                      required
                      autoFocus
                      value={newName}
                      placeholder="e.g. Nusrat Jahan"
                      onChange={(e) => setNewName(e.target.value)}
                    />
                  </label>

                  <div className="admin-field admin-dropdown-field">
                    <span>Staff role</span>
                    <StyledDropdown
                      label="Staff role"
                      value={newRole}
                      options={ROLES}
                      onChange={setNewRole}
                    />
                  </div>

                  <label className="admin-field">
                    <span>Work email (for invite)</span>
                    <input
                      type="email"
                      required
                      value={newEmail}
                      placeholder="e.g. nusrat.guide@tourostad.com"
                      onChange={(e) => setNewEmail(e.target.value)}
                    />
                  </label>

                  <label className="admin-field">
                    <span>Mobile number</span>
                    <input
                      type="tel"
                      value={newPhone}
                      placeholder="e.g. +880 1711-556677"
                      onChange={(e) => setNewPhone(e.target.value)}
                    />
                  </label>

                  <div className="admin-field admin-dropdown-field">
                    <span>Base city</span>
                    <StyledDropdown
                      label="Base city"
                      value={newCity}
                      options={CITIES}
                      onChange={setNewCity}
                    />
                  </div>

                  <div className="admin-field admin-dropdown-field">
                    <span>Assigned tour package</span>
                    <StyledDropdown
                      label="Assigned tour"
                      value={newTour}
                      options={tourOptions}
                      onChange={(val) => {
                        setNewTour(val);
                        setNewTourCode(generateTourCode(val));
                      }}
                    />
                  </div>

                  <div className="admin-field">
                    <span>Staff panel login password</span>
                    <div style={{ display: 'flex', gap: 8 }}>
                      <input
                        required
                        value={newPassword}
                        placeholder="Generate or enter a password"
                        onChange={(e) => setNewPassword(e.target.value)}
                        style={{
                          flex: 1,
                          height: 44,
                          padding: '0 12px',
                          borderRadius: 12,
                          border: '1px solid var(--admin-border)',
                          background: '#fbfdfc',
                          fontFamily: 'monospace',
                        }}
                      />
                      <button
                        type="button"
                        className="soft-button"
                        onClick={() => setNewPassword(generatePassword(newName || 'Guide'))}
                      >
                        Generate
                      </button>
                    </div>
                  </div>

                  <div className="admin-field">
                    <span>Tour access code</span>
                    <div style={{ display: 'flex', gap: 8 }}>
                      <input
                        required
                        value={newTourCode}
                        placeholder="e.g. TOUR-BAN-001"
                        onChange={(e) => setNewTourCode(e.target.value)}
                        style={{
                          flex: 1,
                          height: 44,
                          padding: '0 12px',
                          borderRadius: 12,
                          border: '1px solid var(--admin-border)',
                          background: '#fbfdfc',
                          fontFamily: 'monospace',
                          fontWeight: 700,
                        }}
                      />
                      <button
                        type="button"
                        className="soft-button"
                        onClick={() => setNewTourCode(generateTourCode(newTour))}
                      >
                        Regenerate
                      </button>
                    </div>
                  </div>

                  <div className="admin-field is-full">
                    <label className="admin-switch-row">
                      <div>
                        <strong>Send email invitation with login credentials</strong>
                        <small>
                          Includes Staff Panel URL (/staff), temporary password, and
                          assigned tour code.
                        </small>
                      </div>
                      <input
                        type="checkbox"
                        className="admin-switch"
                        checked={sendInviteEmail}
                        onChange={(e) => setSendInviteEmail(e.target.checked)}
                      />
                    </label>
                  </div>
                </div>
              </div>

              <div className="admin-modal-footer staff-invite-footer">
                <button type="submit" className="primary-button">
                  {sendInviteEmail
                    ? 'Create account & send email invite'
                    : 'Create staff account'}
                </button>
                <button
                  type="button"
                  className="soft-button"
                  onClick={closeInviteForm}
                >
                  Cancel
                </button>
              </div>
            </form>
          </div>
        </div>
      )}

      {/* Staff Directory Table */}
      <section className="admin-card">
        <div className="admin-toolbar">
          <div className="admin-search-wrap">
            <span className="admin-search-icon" aria-hidden="true">
              ⌕
            </span>
            <input
              value={query}
              onChange={(e) => setQuery(e.target.value)}
              placeholder="Search staff name, email, tour code, or role..."
              aria-label="Search staff"
            />
          </div>
          <button
            type="button"
            className="primary-button"
            onClick={openInviteForm}
          >
            {t('+ Invite team member')}
          </button>
        </div>

        <AdminTable>
          <thead>
            <tr>
              <th>{t('Staff Member')}</th>
              <th>{t('Role & Hub')}</th>
              <th>{t('Assigned Tour')}</th>
              <th>{t('Tour Access Code')}</th>
              <th>{t('Status')}</th>
              <th>{t('Action')}</th>
            </tr>
          </thead>
          <tbody>
            {visible.map((member) => (
              <tr key={member.id}>
                <td>
                  <b>{member.name}</b>
                  <small>
                    {member.staffCode} · {member.email}
                  </small>
                </td>
                <td>
                  <b>{t(member.role)}</b>
                  <small>{t(member.baseCity)}</small>
                </td>
                <td>
                  <b>{t(member.assignedTour)}</b>
                  <small>{localizeDigits(member.lastLogin)}</small>
                </td>
                <td>
                  <span
                    className="admin-badge is-sky"
                    style={{ fontFamily: 'monospace' }}
                  >
                    {member.tourAccessCode}
                  </span>
                </td>
                <td>
                  <span className={`admin-badge ${statusClass(member.status)}`}>
                    {t(member.status)}
                  </span>
                </td>
                <td>
                  <button
                    type="button"
                    className="text-link"
                    onClick={() => {
                      setManagingId(member.id);
                      setShowPass(false);
                      setDeletingId(null);
                    }}
                  >
                    {t('Manage')}
                  </button>
                </td>
              </tr>
            ))}
          </tbody>
        </AdminTable>
      </section>

      {/* Manage Staff Modal Popup */}
      {managingMember && (
        <div
          className="admin-modal-backdrop"
          role="presentation"
          onClick={(e) => {
            if (e.target === e.currentTarget) setManagingId(null);
          }}
        >
          <div
            className="admin-modal"
            role="dialog"
            aria-modal="true"
            aria-labelledby="manage-staff-title"
          >
            <div className="admin-modal-header">
              <div>
                <span className="admin-hero-badge">
                  <i aria-hidden="true" /> {managingMember.staffCode} ·{' '}
                  {managingMember.status}
                </span>
                <h3 id="manage-staff-title">{managingMember.name}</h3>
                <p>
                  {managingMember.role} · {managingMember.email}
                </p>
              </div>
              <button
                type="button"
                className="admin-modal-close"
                aria-label="Close staff management modal"
                onClick={() => setManagingId(null)}
              >
                ×
              </button>
            </div>

            <div className="admin-modal-body">
              <div className="admin-modal-section is-highlight">
                <div className="admin-modal-section-title">
                  Staff panel credentials &amp; tour code
                </div>
                <div style={{ display: 'grid', gap: 12 }}>
                  <div className="admin-field">
                    <span>Tour access code</span>
                    <div
                      style={{
                        display: 'grid',
                        gridTemplateColumns: 'minmax(0, 1fr) auto auto',
                        gap: 8,
                        alignItems: 'center',
                      }}
                    >
                      <input
                        value={managingMember.tourAccessCode}
                        placeholder="Enter tour access code"
                        onChange={(e) =>
                          updateMember(managingMember.id, {
                            tourAccessCode: e.target.value,
                          })
                        }
                        style={{
                          minWidth: 0,
                          width: '100%',
                          height: 42,
                          padding: '0 12px',
                          borderRadius: 10,
                          border: '1px solid #cde5de',
                          background: '#fff',
                          fontFamily: 'monospace',
                          fontWeight: 700,
                        }}
                      />
                      <button
                        type="button"
                        className="admin-row-btn"
                        onClick={() =>
                          copyText('tour code', managingMember.tourAccessCode)
                        }
                      >
                        Copy
                      </button>
                      <button
                        type="button"
                        className="admin-row-btn"
                        onClick={() => {
                          const code = generateTourCode(
                            managingMember.assignedTour,
                          );
                          updateMember(managingMember.id, {
                            tourAccessCode: code,
                          });
                          setToast(`Rotated tour code to ${code}.`);
                        }}
                      >
                        Rotate
                      </button>
                    </div>
                  </div>

                  <div className="admin-field">
                    <span>Staff panel password</span>
                    <div
                      style={{
                        display: 'grid',
                        gridTemplateColumns: 'minmax(0, 1fr) auto auto',
                        gap: 8,
                        alignItems: 'center',
                      }}
                    >
                      <input
                        type={showPass ? 'text' : 'password'}
                        value={managingMember.password}
                        placeholder="Enter a new staff password"
                        onChange={(e) =>
                          updateMember(managingMember.id, {
                            password: e.target.value,
                          })
                        }
                        style={{
                          minWidth: 0,
                          width: '100%',
                          height: 42,
                          padding: '0 12px',
                          borderRadius: 10,
                          border: '1px solid #cde5de',
                          background: '#fff',
                          fontFamily: 'monospace',
                        }}
                      />
                      <button
                        type="button"
                        className="admin-row-btn"
                        onClick={() => setShowPass((v) => !v)}
                      >
                        {showPass ? 'Hide' : 'Show'}
                      </button>
                      <button
                        type="button"
                        className="admin-row-btn"
                        onClick={() => {
                          const pass = generatePassword(managingMember.name);
                          updateMember(managingMember.id, { password: pass });
                          setShowPass(true);
                          setToast(`Generated new password for ${managingMember.name}.`);
                        }}
                      >
                        Reset
                      </button>
                    </div>
                  </div>
                </div>
              </div>

              <div className="admin-modal-section">
                <div className="admin-modal-section-title">
                  Assignment, role &amp; account status
                </div>
                <div className="admin-form-grid">
                  <div className="admin-field admin-dropdown-field">
                    <span>Role</span>
                    <StyledDropdown
                      label="Role"
                      value={managingMember.role}
                      options={ROLES}
                      onChange={(role) =>
                        updateMember(managingMember.id, { role })
                      }
                    />
                  </div>
                  <div className="admin-field admin-dropdown-field">
                    <span>Assigned tour</span>
                    <StyledDropdown
                      label="Assigned tour"
                      value={managingMember.assignedTour}
                      options={tourOptions}
                      onChange={(assignedTour) =>
                        updateMember(managingMember.id, { assignedTour })
                      }
                    />
                  </div>
                  <div className="admin-field admin-dropdown-field">
                    <span>Account status</span>
                    <StyledDropdown
                      label="Account status"
                      value={managingMember.status}
                      options={STATUSES}
                      onChange={(st) =>
                        updateMember(managingMember.id, {
                          status: st as AdminStaffMember['status'],
                        })
                      }
                    />
                  </div>
                  <label className="admin-field">
                    <span>Phone number</span>
                    <input
                      value={managingMember.phone}
                      placeholder="e.g. +880 1711-556677"
                      onChange={(e) =>
                        updateMember(managingMember.id, {
                          phone: e.target.value,
                        })
                      }
                    />
                  </label>
                </div>
              </div>
            </div>

            <div className="admin-modal-footer">
              <div style={{ display: 'flex', gap: 8, flexWrap: 'wrap' }}>
                <a
                  className="soft-button"
                  href={`mailto:${managingMember.email}?subject=${encodeURIComponent(`Your Tour Ostad Staff Panel Access (${managingMember.tourAccessCode})`)}&body=${encodeURIComponent(`Hi ${managingMember.name},\n\nYou have been invited to the Tour Ostad Staff Panel.\n\nRole: ${managingMember.role}\nAssigned Tour: ${managingMember.assignedTour}\nTour Access Code: ${managingMember.tourAccessCode}\nPassword: ${managingMember.password}\n\nSign in at: /staff\n`)}`}
                  onClick={() =>
                    setToast(`Email invite prepared for ${managingMember.email}.`)
                  }
                >
                  ✉ Email invite &amp; credentials
                </a>
                {deletingId === managingMember.id ? (
                  <>
                    <button
                      type="button"
                      className="red-button"
                      onClick={() => removeMember(managingMember.id)}
                    >
                      Confirm remove
                    </button>
                    <button
                      type="button"
                      className="soft-button"
                      onClick={() => setDeletingId(null)}
                    >
                      Cancel
                    </button>
                  </>
                ) : (
                  <button
                    type="button"
                    className="admin-row-btn is-danger"
                    onClick={() => setDeletingId(managingMember.id)}
                  >
                    Remove staff
                  </button>
                )}
              </div>

              <button
                type="button"
                className="primary-button"
                onClick={() => {
                  setToast(`Saved changes for ${managingMember.name}.`);
                  setManagingId(null);
                }}
              >
                Save &amp; close
              </button>
            </div>
          </div>
        </div>
      )}
    </AdminShell>
  );
}
