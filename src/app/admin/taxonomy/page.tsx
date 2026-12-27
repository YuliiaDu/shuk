import { redirect } from 'next/navigation';
import { adminAccess } from '../../../lib/admin/authorize';
import { taxonomyAction } from './actions';

export const dynamic = 'force-dynamic';

export default async function TaxonomyPage({ searchParams }: { searchParams: Promise<{ saved?: string; error?: string }> }) {
  const access = await adminAccess();
  if (access.status !== 200) redirect('/admin/sign-in');
  const { saved, error } = await searchParams;
  const { data } = await access.db.from('taxonomy').select('kind,id,labels,enabled,journey').order('kind').order('id');
  return <main className="admin-main">
    <header className="admin-page-head"><h1>Taxonomy</h1></header>
    <p className="meta">Categories, actions, locations, platform languages and types. Disabling a term hides it from new guest requests.</p>
    {saved && <p role="status" className="notice">Saved.</p>}
    {error && <p role="alert" className="field-error">{error.replaceAll('_', ' ').toLowerCase()}</p>}
    <div className="admin-panel admin-scroll"><table className="admin-table">
      <caption className="sr-only">Managed terms</caption>
      <thead><tr><th scope="col">Kind</th><th scope="col">Term</th><th scope="col">Labels and state</th></tr></thead>
      <tbody>{(data ?? []).map(row => <tr key={`${row.kind}:${row.id}`}>
        <td>{row.kind}{row.journey ? ` · ${row.journey}` : ''}</td>
        <th scope="row">{row.id}</th>
        <td><form className="admin-inline-form" action={taxonomyAction}>
          <input type="hidden" name="kind" value={row.kind} /><input type="hidden" name="id" value={row.id} />
          <label>EN <input name="en" defaultValue={row.labels.en} required /></label>
          <label>UA <input name="uk" defaultValue={row.labels.uk} required /></label>
          <label>DE <input name="de" defaultValue={row.labels.de} required /></label>
          <label><input type="checkbox" name="enabled" defaultChecked={row.enabled} /> Enabled</label>
          <button className="text-button" type="submit">Save {row.id}</button>
        </form></td>
      </tr>)}</tbody>
    </table></div>
  </main>;
}
