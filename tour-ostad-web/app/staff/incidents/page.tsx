'use client';

import { FieldWork } from '@/components/live-field-work';
import { FormEvent, useState } from 'react';
import Link from 'next/link';
import { StyledDropdown } from '@/components/styled-dropdown';
export default function StaffIncidentsPage() {
  return process.env.NEXT_PUBLIC_USE_MOCK_API === 'false' ? <FieldWork mode="incidents" /> : <DemoPage />;
}
function DemoPage() { const [sent, setSent] = useState(false); const [severity, setSeverity] = useState('Normal'); function submit(event: FormEvent) { event.preventDefault(); setSent(true); } return <section className="page-shell staff-page"><div className="page-heading"><Link className="text-link" href="/staff">← Back to field view</Link><div className="eyebrow">Field report</div><h1>Report what happened.</h1><p>Add a clear note so the manager can respond quickly and the audit trail stays complete.</p></div><form className="account-card" onSubmit={submit}><label className="form-field"><span>Incident title</span><input required placeholder="e.g. Vehicle delay" /></label><StyledDropdown label="Severity" value={severity} onChange={setSeverity} options={['Normal', 'High', 'Critical']} /><label className="form-field"><span>Details</span><textarea required rows={6} placeholder="What happened, and what action was taken?" /></label>{sent ? <p className="status">Incident saved in demo mode. Connect POST /api/v1/incidents for production.</p> : <button className="red-button" type="submit">Submit incident report</button>}</form></section>; }
