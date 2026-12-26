import Link from 'next/link';
import { redirect } from 'next/navigation';
import { adminAccess } from '../../../lib/admin/authorize';

export const dynamic = 'force-dynamic';

const statuses = ['all', 'draft', 'published', 'inactive', 'archived'] as const;

export default async function PlatformsPage({ searchParams }: { searchParams: Promise<{ q?: string; status?: string; saved?: string; error?: string }> }) {
  const access = await adminAccess();
  if (access.status !== 200) redirect('/admin/sign-in');
  const { q = '', status = 'all', saved, error } = await searchParams;
  let query = access.db.from('platforms').select('id,name,type_id,publication,verification,last_checked_at,version').order('name').limit(100);
  if (q) query = query.ilike('name', `%${q.replaceAll('%', '')}%`);
  if (statuses.includes(status as typeof statuses[number]) && status !== 'all') query = query.eq('publication', status);
  const { data, error: loadError } = await query;
  return <main className="admin-main">
    <header className="admin-page-head"><h1>Platforms</h1><Link className="primary-button" href="/admin/platforms/new">Add platform</Link></header>
    {saved && <p role="status" className="notice">Saved.</p>}
    {error && <p role="alert" className="field-error">{error.replaceAll('_', ' ').toLowerCase()}</p>}
    <form className="admin-filters" method="get">
      <div className="field"><label htmlFor="q">Search</label><input id="q" name="q" defaultValue={q} /></div>
      <div className="field"><label htmlFor="status">Status</label><select id="status" name="status" defaultValue={status}>{statuses.map(value => <option key={value}>{value}</option>)}</select></div>
      <button className="text-button" type="submit">Filter</button>
    </form>
    {loadError && <p role="alert" className="field-error">Could not load platforms.</p>}
    <table className="admin-table">
      <caption className="sr-only">Platform directory</caption>
      <thead><tr><th scope="col">Name</th><th scope="col">Type</th><th scope="col">Status</th><th scope="col">Verification</th><th scope="col">Last checked</th><th scope="col"><span className="sr-only">Edit</span></th></tr></thead>
      <tbody>{(data ?? []).map(row => <tr key={row.id}>
        <th scope="row">{row.name}</th><td>{row.type_id}</td><td>{row.publication}</td><td>{row.verification}</td>
        <td>{row.last_checked_at ? new Date(row.last_checked_at).toLocaleDateString('en-GB', { timeZone: 'Europe/Berlin' }) : '—'}</td>
        <td><Link href={`/admin/platforms/${row.id}`}>Edit<span className="sr-only"> {row.name}</span></Link></td>
      </tr>)}</tbody>
    </table>
    {!(data ?? []).length && <p className="meta">No platforms match this filter.</p>}
  </main>;
}
