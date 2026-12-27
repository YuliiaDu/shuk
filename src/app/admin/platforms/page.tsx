import './platforms-admin.css';
import Link from 'next/link';
import { redirect } from 'next/navigation';
import { adminAccess } from '../../../lib/admin/authorize';
import { StatusBadge, MetadataTag } from '../badges';

export const dynamic = 'force-dynamic';

const statuses = ['all', 'draft', 'published', 'inactive', 'archived'] as const;
const languageCodes: Record<string, string> = { en: 'EN', uk: 'UA', de: 'DE', ru: 'RU' };

export default async function PlatformsPage({ searchParams }: { searchParams: Promise<{ q?: string; status?: string; type?: string; saved?: string; error?: string }> }) {
  const access = await adminAccess();
  if (access.status !== 200) redirect('/admin/sign-in');
  const { q = '', status = 'all', type = 'all', saved, error } = await searchParams;

  const [types, languages] = await Promise.all([
    access.db.from('taxonomy').select('id,labels').eq('kind', 'type').eq('enabled', true).order('id'),
    access.db.from('platform_languages').select('platform_id,language_id'),
  ]);

  let query = access.db.from('platforms').select('id,name,type_id,publication,verification,last_checked_at,version').order('name').limit(200);
  if (q) query = query.ilike('name', `%${q.replaceAll('%', '')}%`);
  if (statuses.includes(status as typeof statuses[number]) && status !== 'all') query = query.eq('publication', status);
  if (type !== 'all') query = query.eq('type_id', type);
  const { data, error: loadError } = await query;

  const typeLabels = new Map((types.data ?? []).map(row => [row.id, row.labels.en as string]));
  const languagesByPlatform = new Map<string, string[]>();
  for (const row of languages.data ?? []) {
    const list = languagesByPlatform.get(row.platform_id) ?? [];
    list.push(languageCodes[row.language_id] ?? row.language_id.toUpperCase());
    languagesByPlatform.set(row.platform_id, list);
  }

  return <main className="admin-main">
    <header className="admin-page-head"><h1>Platforms</h1><Link className="primary-button" href="/admin/platforms/new">Add platform</Link></header>
    {saved && <p role="status" className="notice">Saved.</p>}
    {error && <p role="alert" className="field-error">{error.replaceAll('_', ' ').toLowerCase()}</p>}
    <form className="admin-filters" method="get">
      <div className="field"><label htmlFor="q">Search</label><input id="q" name="q" defaultValue={q} placeholder="Search platforms" /></div>
      <div className="field"><label htmlFor="status">Status</label><select id="status" name="status" defaultValue={status}>{statuses.map(value => <option key={value} value={value}>{value === 'all' ? 'All statuses' : value}</option>)}</select></div>
      <div className="field"><label htmlFor="type">Type</label><select id="type" name="type" defaultValue={type}><option value="all">All types</option>{(types.data ?? []).map(row => <option key={row.id} value={row.id}>{row.labels.en}</option>)}</select></div>
      <button className="text-button" type="submit">Filter</button>
    </form>
    {loadError && <p role="alert" className="field-error">Could not load platforms.</p>}
    <div className="admin-panel admin-scroll">
      <table className="admin-table admin-table--fixed">
        <caption className="sr-only">Platform directory</caption>
        <colgroup><col /><col style={{ width: '17%' }} /><col style={{ width: '21%' }} /><col style={{ width: '11%' }} /><col style={{ width: '15%' }} /><col style={{ width: '8%' }} /></colgroup>
        <thead><tr><th scope="col">Name</th><th scope="col">Status</th><th scope="col">Type</th><th scope="col">Languages</th><th scope="col">Last checked</th><th scope="col"><span className="sr-only">Edit</span></th></tr></thead>
        <tbody>{(data ?? []).map(row => <tr key={row.id}>
          <th scope="row">{row.name}</th>
          <td><StatusBadge publication={row.publication} verification={row.verification} /></td>
          <td><MetadataTag>{typeLabels.get(row.type_id) ?? row.type_id}</MetadataTag></td>
          <td className="meta-cell">{(languagesByPlatform.get(row.id) ?? []).join(', ') || '—'}</td>
          <td className="meta-cell">{row.last_checked_at ? new Date(row.last_checked_at).toLocaleDateString('en-GB', { timeZone: 'Europe/Berlin' }) : '—'}</td>
          <td><Link href={`/admin/platforms/${row.id}`}>Edit<span className="sr-only"> {row.name}</span></Link></td>
        </tr>)}</tbody>
      </table>
      {!(data ?? []).length && <p className="meta">No platforms match this filter.</p>}
    </div>
    <p className="meta">Showing {(data ?? []).length} platform{(data ?? []).length === 1 ? '' : 's'}.</p>
  </main>;
}
