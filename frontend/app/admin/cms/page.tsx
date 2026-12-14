'use client';

import { useState } from 'react';
import { AdminShell } from '@/components/admin-shell';

const content = [['Homepage hero', 'home', 'Published'], ['FAQ content', 'faq', 'Published'], ['Terms and policies', 'terms', 'Needs review'], ['About Tour Ostad', 'about', 'Draft']];
export default function AdminCmsPage() { const [message, setMessage] = useState(''); return <AdminShell title="Content and CMS" subtitle="Keep the public story, help content, and policies current."><div className="admin-content-grid">{content.map(([title, slug, status]) => <article className="panel cms-card" key={slug}><div className="eyebrow">/{slug}</div><h3>{title}</h3><p>Manage localized copy, images, and publishing state for this content block.</p><span className={`status ${status === 'Needs review' ? 'warn' : status === 'Draft' ? 'red' : ''}`}>{status}</span><button className="soft-button staff-action" type="button" onClick={() => setMessage(`${title} editor opened. Connect the CMS resource endpoint.`)}>Open editor</button></article>)}</div>{message && <p className="status admin-feedback">{message}</p>}</AdminShell>; }
