'use client';

import Link from 'next/link';
import { usePathname } from 'next/navigation';
import type { ReactNode } from 'react';

const items = [
  { href: '/admin/platforms', label: 'Platforms' },
  { href: '/admin/taxonomy', label: 'Taxonomy' },
  { href: '/admin/ranking', label: 'Ranking' },
  { href: '/admin/suggestions', label: 'Suggestions', counter: true },
  { href: '/admin/feedback', label: 'Feedback' },
  { href: '/admin/analytics', label: 'Analytics' },
];

const authRoutes = ['/admin/sign-in', '/admin/accept-invite'];

export function AdminChrome({ children, suggestions }: { children: ReactNode; suggestions: number }) {
  const pathname = usePathname();
  if (authRoutes.includes(pathname)) return <div className="admin-auth">{children}</div>;
  return <>
    <aside className="admin-sidebar">
      <div className="admin-brand"><strong>SHUK</strong><span>Admin</span></div>
      <nav className="admin-nav" aria-label="Admin">
        {items.map(item => <Link
          key={item.href}
          href={item.href}
          aria-current={pathname.startsWith(item.href) ? 'page' : undefined}
        >
          {item.label}{item.counter && suggestions > 0 ? ` (${suggestions})` : ''}
        </Link>)}
      </nav>
    </aside>
    <div className="admin-content">{children}</div>
  </>;
}
