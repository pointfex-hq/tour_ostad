import Link from 'next/link';
export default function NotFound() { return <section className="page-shell"><div className="empty-state"><div className="big-icon">✦</div><h1>That path wandered off.</h1><p>We could not find the page you requested.</p><Link className="primary-button" href="/">Back to discover</Link></div></section>; }
