import Link from 'next/link';
import { redirect } from 'next/navigation';
import { adminAccess } from '../../../lib/admin/authorize';
import { suggestionAction } from './actions';

export const dynamic = 'force-dynamic';

export default async function SuggestionsPage({ searchParams }: { searchParams: Promise<{ saved?: string; error?: string }> }) {
  const access = await adminAccess();
  if (access.status !== 200) redirect('/admin/sign-in');
  const { saved, error } = await searchParams;
  const { data } = await access.db.from('suggestions').select('id,name,url,type_id,categories,languages,comment,status,submitted_at,draft_platform_id').order('submitted_at');
  return <main className="admin-main">
    <header className="admin-page-head"><h1>Suggestions</h1></header>
    {saved && <p role="status" className="notice">Decision recorded.</p>}
    {error && <p role="alert" className="field-error">{error.replaceAll('_', ' ').toLowerCase()}</p>}
    <ul className="admin-list">{(data ?? []).map(row => <li key={row.id} className="admin-card">
      <h2>{row.name} <span className="tag">{row.status}</span></h2>
      <p><a href={row.url} rel="noreferrer noopener" target="_blank">{row.url}</a></p>
      <p className="meta">{row.type_id} · {row.categories.join(', ')} · {row.languages.join(', ')}</p>
      {row.comment && <p>{row.comment}</p>}
      {row.status === 'pending' ? <div className="chip-grid">
        <form action={suggestionAction}><input type="hidden" name="id" value={row.id} /><input type="hidden" name="decision" value="approved" /><button className="text-button" type="submit">Approve as draft</button></form>
        <form action={suggestionAction}><input type="hidden" name="id" value={row.id} /><input type="hidden" name="decision" value="rejected" /><button className="text-button" type="submit">Reject</button></form>
      </div> : row.draft_platform_id && <Link href={`/admin/platforms/${row.draft_platform_id}`}>Edit draft platform</Link>}
    </li>)}</ul>
    {!(data ?? []).length && <p className="meta">No suggestions yet.</p>}
  </main>;
}
