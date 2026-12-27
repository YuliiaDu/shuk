import { redirect } from 'next/navigation';
import { adminAccess } from '../../../lib/admin/authorize';

export const dynamic = 'force-dynamic';

export default async function FeedbackPage() {
  const access = await adminAccess();
  if (access.status !== 200) redirect('/admin/sign-in');
  const { data } = await access.db.from('feedback').select('id,answer,comment,submitted_at').order('submitted_at', { ascending: false }).limit(100);
  return <main className="admin-main">
    <header className="admin-page-head"><h1>Feedback</h1></header>
    <div className="admin-panel admin-scroll"><table className="admin-table">
      <caption className="sr-only">Guest feedback</caption>
      <thead><tr><th scope="col">When</th><th scope="col">Answer</th><th scope="col">Comment</th></tr></thead>
      <tbody>{(data ?? []).map(row => <tr key={row.id}>
        <td>{new Date(row.submitted_at).toLocaleString('en-GB', { timeZone: 'Europe/Berlin' })}</td>
        <td>{row.answer === 'yes' ? 'Yes' : 'Not really'}</td>
        <td>{row.comment ?? '—'}</td>
      </tr>)}</tbody>
    </table></div>
    {!(data ?? []).length && <p className="meta">No feedback yet.</p>}
  </main>;
}
