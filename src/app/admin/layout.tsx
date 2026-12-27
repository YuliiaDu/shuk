import type { Metadata } from 'next';
import type { ReactNode } from 'react';
import { Onest } from 'next/font/google';
import { adminAccess } from '../../lib/admin/authorize';
import { AdminChrome } from './admin-chrome';
import '../globals.css';

const onest = Onest({ subsets: ['latin', 'cyrillic'], variable: '--font-onest' });

export const metadata: Metadata = { title: 'SHUK admin' };

export default async function AdminLayout({ children }: { children: ReactNode }) {
  let pending = 0;
  const access = await adminAccess();
  if (access.status === 200) {
    const { count } = await access.db.from('suggestions').select('id', { count: 'exact', head: true }).eq('status', 'pending');
    pending = count ?? 0;
  }
  return <html lang="en" className={onest.variable}><body><div className="admin-shell"><AdminChrome suggestions={pending}>{children}</AdminChrome></div></body></html>;
}
