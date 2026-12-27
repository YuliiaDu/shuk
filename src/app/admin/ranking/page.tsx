import { redirect } from 'next/navigation';
import { adminAccess } from '../../../lib/admin/authorize';
import { weightsAction } from './actions';

export const dynamic = 'force-dynamic';

export default async function RankingPage({ searchParams }: { searchParams: Promise<{ saved?: string; error?: string }> }) {
  const access = await adminAccess();
  if (access.status !== 200) redirect('/admin/sign-in');
  const { saved, error } = await searchParams;
  const { data } = await access.db.from('ranking_settings').select('*').eq('singleton', true).maybeSingle();
  const rows = [
    ['category', 'Category overlap', data?.category_weight],
    ['locality', 'Locality', data?.locality_weight],
    ['language', 'Preferred language', data?.language_weight],
    ['verification', 'Verified status', data?.verification_weight],
  ] as const;
  return <main className="admin-main">
    <header className="admin-page-head"><h1>Ranking weights</h1></header>
    <p className="meta">Weights change order only. They never make an ineligible platform eligible. Language weight must stay between 1 and 10.</p>
    {saved && <p role="status" className="notice">Saved.</p>}
    {error && <p role="alert" className="field-error">{error.replaceAll('_', ' ').toLowerCase()}</p>}
    <form className="admin-card" action={weightsAction}>
      {rows.map(([name, label, value]) => <div className="field" key={name}><label htmlFor={name}>{label}</label><input id={name} name={name} type="number" min={name === 'language' ? 1 : 0} max={10} defaultValue={value ?? 0} required /></div>)}
      <button className="primary-button" type="submit">Save weights</button>
    </form>
  </main>;
}
