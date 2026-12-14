'use client';

import { LiveStaff } from '@/components/live-staff';
import { useState } from 'react';
import { AdminShell, AdminTable } from '@/components/admin-shell';
const staff = [['Rafi Ahmed', 'Guide', 'Sajek, Slow and High', 'Active'], ['Mina Akter', 'Coordinator', 'Saint Martin Blue', 'Active'], ['Tanvir Hasan', 'Driver', 'Sylhet Tea Trails', 'On leave']];
export default function AdminStaffPage() {
  return process.env.NEXT_PUBLIC_USE_MOCK_API === 'false' ? <LiveStaff /> : <DemoPage />;
}
function DemoPage() { const [message, setMessage] = useState(''); return <AdminShell title="Staff and guides" subtitle="Assign field teams and keep operational access current."><div className="admin-toolbar"><span className="filter-count">3 team members in the demo workspace</span><button className="primary-button" type="button" onClick={() => setMessage('Invite flow opened. Connect POST /api/v1/admin/staff/invitations.')}>Invite team member</button></div><AdminTable><thead><tr><th>Name</th><th>Role</th><th>Assigned tour</th><th>Status</th><th /></tr></thead><tbody>{staff.map((row) => <tr key={row[0]}><td><b>{row[0]}</b></td><td>{row[1]}</td><td>{row[2]}</td><td><span className={`status ${row[3] === 'On leave' ? 'warn' : ''}`}>{row[3]}</span></td><td><button className="text-link" type="button" onClick={() => setMessage(`${row[0]} selected for assignment.`)}>Manage</button></td></tr>)}</tbody></AdminTable>{message && <p className="status admin-feedback">{message}</p>}</AdminShell>; }
