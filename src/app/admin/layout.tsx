import type { Metadata } from 'next';
import type { ReactNode } from 'react';
import Link from 'next/link';
import '../globals.css';

export const metadata: Metadata = { title: 'SHUK admin' };

export default function AdminLayout({ children }: { children: ReactNode }) {
  return <html lang="en"><body><div className="admin-shell">
    <header className="admin-header"><span className="wordmark">SHUK admin</span><nav className="admin-nav" aria-label="Admin">
      <Link href="/admin/platforms">Platforms</Link>
      <Link href="/admin/taxonomy">Taxonomy</Link>
      <Link href="/admin/ranking">Ranking</Link>
      <Link href="/admin/suggestions">Suggestions</Link>
      <Link href="/admin/feedback">Feedback</Link>
      <Link href="/admin/analytics">Analytics</Link>
    </nav></header>
    {children}
  </div></body></html>;
}
