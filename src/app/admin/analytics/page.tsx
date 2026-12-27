import { redirect } from 'next/navigation';
import { adminAccess } from '../../../lib/admin/authorize';
import { loadAnalytics } from '../../../lib/analytics';
import { formatRate } from '../../../lib/metrics';

export const dynamic = 'force-dynamic';

export default async function AnalyticsPage() {
  const access = await adminAccess();
  if (access.status !== 200) redirect('/admin/sign-in');
  const summary = await loadAnalytics();
  return <main className="admin-main">
    <header className="admin-page-head"><h1>Analytics</h1></header>
    <p className="meta">Europe/Berlin periods. A rate shows “Not enough data” when its denominator is zero.</p>
    <dl className="admin-metrics">
      <div><dt>Recommendation sessions, last 7 days</dt><dd>{summary.weeklySessions}</dd></div>
      <div><dt>Search-to-recommendation conversion</dt><dd>{formatRate(summary.conversion)}</dd></div>
      <div><dt>Recommendation click-through</dt><dd>{formatRate(summary.clickThrough)}</dd></div>
      <div><dt>Successful Match Rate</dt><dd>{formatRate(summary.matchRate)}</dd></div>
      <div><dt>30-day repeat usage</dt><dd>{formatRate(summary.repeat)}</dd></div>
      <div><dt>Published and verified platforms</dt><dd>{summary.verifiedCount}</dd></div>
      <div><dt>Suggestions this month</dt><dd>{summary.suggestionsThisMonth}</dd></div>
    </dl>
    <section className="admin-panel"><h2>Sessions per day</h2><table className="admin-table"><thead><tr><th scope="col">Day</th><th scope="col">Sessions</th></tr></thead><tbody>{summary.dailySessions.map(row => <tr key={row.day}><td>{row.day}</td><td>{row.count}</td></tr>)}</tbody></table></section>
    <section className="admin-panel"><h2>Most opened platforms</h2>{summary.topPlatforms.length ? <ol>{summary.topPlatforms.map(row => <li key={row.name}>{row.name} — {row.openings}</li>)}</ol> : <p className="meta">Not enough data.</p>}</section>
  </main>;
}
