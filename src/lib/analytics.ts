import { serverSupabase } from './supabase/server';
import { rate, type Rate } from './metrics';

export type AnalyticsSummary = {
  weeklySessions: number;
  dailySessions: { day: string; count: number }[];
  conversion: Rate;
  clickThrough: Rate;
  matchRate: Rate;
  verifiedCount: number;
  suggestionsThisMonth: number;
  topPlatforms: { name: string; openings: number }[];
  repeat: Rate;
};

const BERLIN_DAY = new Intl.DateTimeFormat('en-CA', { timeZone: 'Europe/Berlin', year: 'numeric', month: '2-digit', day: '2-digit' });

export async function loadAnalytics(): Promise<AnalyticsSummary> {
  const db = await serverSupabase();
  const [sessions, feedback, platforms, suggestions, openings, visitors] = await Promise.all([
    db.from('analytics_sessions').select('id,started_at,has_results,has_opening,visitor_id'),
    db.from('analytics_feedback').select('answer'),
    db.from('platforms').select('id,verification,publication'),
    db.from('suggestions').select('submitted_at'),
    db.from('analytics_platform_openings').select('name,openings').order('openings', { ascending: false }).limit(5),
    db.from('opt_in_visitors').select('id,first_session_at,withdrawn_at'),
  ]);
  if (sessions.error || feedback.error || platforms.error || suggestions.error || openings.error || visitors.error) throw new Error('ANALYTICS_UNAVAILABLE');
  const sessionRows = sessions.data ?? [];
  const now = Date.now();
  const weekAgo = now - 7 * 86_400_000;
  const monthPrefix = BERLIN_DAY.format(new Date()).slice(0, 7);
  const byDay = new Map<string, number>();
  const today = BERLIN_DAY.format(new Date(now));
  const todayUtc = Date.parse(`${today}T00:00:00Z`);
  for (let offset = 13; offset >= 0; offset -= 1) {
    byDay.set(new Date(todayUtc - offset * 86_400_000).toISOString().slice(0, 10), 0);
  }
  for (const session of sessionRows) {
    const day = BERLIN_DAY.format(new Date(session.started_at));
    if (byDay.has(day)) byDay.set(day, (byDay.get(day) ?? 0) + 1);
  }
  const answers = feedback.data ?? [];
  const yes = answers.filter(a => a.answer === 'yes').length;
  const no = answers.filter(a => a.answer === 'not_really').length;
  const withResults = sessionRows.filter(s => s.has_results).length;
  const clicked = sessionRows.filter(s => s.has_opening).length;
  const visitorRows = visitors.data ?? [];
  const matured = visitorRows.filter(v => v.first_session_at && now - new Date(v.first_session_at).getTime() >= 30 * 86_400_000);
  const returning = matured.filter(v => sessionRows.filter(s => s.visitor_id === v.id).length > 1).length;
  return {
    weeklySessions: sessionRows.filter(s => new Date(s.started_at).getTime() >= weekAgo).length,
    dailySessions: [...byDay.entries()].map(([day, count]) => ({ day, count })),
    conversion: rate(withResults, sessionRows.length),
    clickThrough: rate(clicked, withResults),
    matchRate: rate(yes, yes + no),
    verifiedCount: (platforms.data ?? []).filter(p => p.publication === 'published' && p.verification === 'verified').length,
    suggestionsThisMonth: (suggestions.data ?? []).filter(s => BERLIN_DAY.format(new Date(s.submitted_at)).slice(0, 7) === monthPrefix).length,
    topPlatforms: (openings.data ?? []).filter(row => row.openings > 0),
    repeat: rate(returning, matured.length),
  };
}

