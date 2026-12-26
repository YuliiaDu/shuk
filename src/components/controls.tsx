import Link from 'next/link';
import type { ReactNode } from 'react';

export function ActionLink({ href, children, label, tone }: { href: string; children: ReactNode; label: string; tone: 'light' | 'dark' }) {
  return <Link href={href} className={`action-link action-link--${tone}`} aria-label={label}>{children}</Link>;
}
