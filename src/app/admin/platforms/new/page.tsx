import Link from 'next/link';
import { redirect } from 'next/navigation';
import { adminAccess } from '../../../../lib/admin/authorize';
import { PlatformForm } from '../PlatformForm';

export const dynamic = 'force-dynamic';

export default async function NewPlatform() {
  const access = await adminAccess();
  if (access.status !== 200) redirect('/admin/sign-in');
  const [types, categories, actions, languages, locations] = await Promise.all([
    access.db.from('taxonomy').select('id,labels').eq('kind', 'type').eq('enabled', true),
    access.db.from('taxonomy').select('id,labels').eq('kind', 'category').eq('enabled', true),
    access.db.from('taxonomy').select('id,labels,journey').eq('kind', 'action').eq('enabled', true),
    access.db.from('taxonomy').select('id,labels').eq('kind', 'language').eq('enabled', true),
    access.db.from('taxonomy').select('id,labels').eq('kind', 'location').eq('enabled', true),
  ]);
  return <main className="admin-main"><header className="admin-page-head"><h1>Add platform</h1><Link className="text-button" href="/admin/platforms">Back to platforms</Link></header>
    <PlatformForm platform={null} options={{ types: types.data ?? [], categories: categories.data ?? [], actions: actions.data ?? [], languages: languages.data ?? [], locations: locations.data ?? [] }} />
  </main>;
}
