import Link from 'next/link';
import { CheckpointManager } from '@/components/checkpoint-manager';
export default function StaffCheckpointsPage() { return <section className="page-shell staff-page"><div className="page-heading"><Link className="text-link" href="/staff">← Back to field view</Link><div className="eyebrow">Departure checklist</div><h1>Move the day forward.</h1><p>Update each checkpoint so guests, coordinators, and admins share the same trip status.</p></div><CheckpointManager mode="staff" /></section>; }
