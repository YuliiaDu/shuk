import Link from 'next/link';
import { redirect } from 'next/navigation';
import { adminAccess } from '../../../../lib/admin/authorize';
import { PlatformForm } from '../PlatformForm';
import { transitionAction } from '../actions';

export const dynamic = 'force-dynamic';

export default async function EditPlatform({ params, searchParams }: { params: Promise<{ id: string }>; searchParams: Promise<{ saved?: string; error?: string }> }) {
  const access = await adminAccess();
  if (access.status !== 200) redirect('/admin/sign-in');
  const { id } = await params;
  const { saved, error } = await searchParams;
  const [platform, types, categories, actions, languages, locations, capabilities, restrictions, platformLanguages] = await Promise.all([
    access.db.from('platforms').select('*').eq('id', id).maybeSingle(),
    access.db.from('taxonomy').select('id,labels').eq('kind', 'type').eq('enabled', true),
    access.db.from('taxonomy').select('id,labels').eq('kind', 'category').eq('enabled', true),
    access.db.from('taxonomy').select('id,labels,journey').eq('kind', 'action').eq('enabled', true),
    access.db.from('taxonomy').select('id,labels').eq('kind', 'language').eq('enabled', true),
    access.db.from('taxonomy').select('id,labels').eq('kind', 'location').eq('enabled', true),
    access.db.from('platform_capabilities').select('action_id,category_id,destination').eq('platform_id', id),
    access.db.from('platform_restrictions').select('action_id,category_id,impact,subtype_note,explanations').eq('platform_id', id),
    access.db.from('platform_languages').select('language_id').eq('platform_id', id),
  ]);
  if (!platform.data) redirect('/admin/platforms');
  return <main className="admin-main">
    <header className="admin-page-head"><h1>{platform.data.name}</h1><Link className="text-button" href="/admin/platforms">Back to platforms</Link></header>
    {saved && <p role="status" className="notice">Saved.</p>}
    {error && <p role="alert" className="field-error">{error.replaceAll('_', ' ').toLowerCase()}</p>}
    <div className="status-panel">
      <form action={transitionAction}><input type="hidden" name="id" value={id} /><input type="hidden" name="version" value={platform.data.version} /><input type="hidden" name="command" value="verify" /><button className="text-button" type="submit">Mark verified now</button></form>
      <form action={transitionAction}><input type="hidden" name="id" value={id} /><input type="hidden" name="version" value={platform.data.version} /><input type="hidden" name="command" value="status" /><label htmlFor="status-publication">New publication status</label><select id="status-publication" name="publication" defaultValue={platform.data.publication}>{['draft', 'published', 'inactive', 'archived'].map(value => <option key={value}>{value}</option>)}</select><button className="text-button" type="submit">Update status</button></form>
    </div>
    <PlatformForm platform={platform.data} options={{ types: types.data ?? [], categories: categories.data ?? [], actions: actions.data ?? [], languages: languages.data ?? [], locations: locations.data ?? [] }} capabilities={capabilities.data ?? []} restrictions={(restrictions.data ?? []).map(r => ({ ...r, explanations: r.explanations as Record<string, string> }))} languages={(platformLanguages.data ?? []).map(row => row.language_id)} />
  </main>;
}
