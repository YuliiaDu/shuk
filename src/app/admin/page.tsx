import { redirect } from 'next/navigation';
import { adminAccess } from '../../lib/admin/authorize';

export const dynamic = 'force-dynamic';

export default async function AdminPage() {
  const access = await adminAccess();
  redirect(access.status === 200 ? '/admin/platforms' : '/admin/sign-in');
}
