'use client';

import { useId, type ReactNode } from 'react';
import {
  Bar,
  BarChart,
  CartesianGrid,
  Cell,
  LabelList,
  ResponsiveContainer,
  Tooltip,
  XAxis,
  YAxis,
} from 'recharts';
import type { AnalyticsSummary } from '../../../lib/analytics';

type ChartRow = { label: string; value: number; name?: string };
type ChartCardProps = {
  id: string;
  title: string;
  description: string;
  labelColumn: string;
  valueColumn: string;
  rows: ChartRow[];
  chartLabel: string;
  children: ReactNode;
};

function ChartCard({ id, title, description, labelColumn, valueColumn, rows, chartLabel, children }: ChartCardProps) {
  const headingId = useId();
  return <section className="tw:min-w-0 tw:rounded-3xl tw:bg-white tw:p-5 tw:shadow-sm" aria-labelledby={headingId}>
    <div className="tw:mb-5">
      <h2 id={headingId} className="tw:text-xl tw:font-semibold tw:tracking-tight">{title}</h2>
      <p className="tw:mt-1 tw:text-sm tw:text-[#574a52]">{description}</p>
    </div>
    {rows.length ? <>
      <div className="tw:h-72 tw:w-full" role="img" aria-label={chartLabel}>{children}</div>
      <details className="tw:mt-4 tw:text-sm" id={id}>
        <summary className="tw:min-h-11 tw:cursor-pointer tw:rounded-lg tw:py-2 tw:font-semibold tw:text-[#7a2e6b]">View data table</summary>
        <div className="tw:mt-2 tw:overflow-x-auto">
          <table className="tw:w-full tw:border-collapse tw:text-left">
            <thead><tr><th scope="col" className="tw:border-b tw:border-[#e5e0d5] tw:py-2 tw:pr-4">{labelColumn}</th><th scope="col" className="tw:border-b tw:border-[#e5e0d5] tw:py-2 tw:text-right">{valueColumn}</th></tr></thead>
            <tbody>{rows.map(row => <tr key={row.label}><th scope="row" className="tw:border-b tw:border-[#e5e0d5] tw:py-2 tw:pr-4 tw:font-normal">{row.name ?? row.label}</th><td className="tw:border-b tw:border-[#e5e0d5] tw:py-2 tw:text-right tw:font-semibold">{row.value}</td></tr>)}</tbody>
          </table>
        </div>
      </details>
    </> : <p className="tw:rounded-2xl tw:bg-[#f6f2ea] tw:p-6 tw:text-sm tw:text-[#574a52]">Not enough data yet.</p>}
  </section>;
}

const tooltipStyle = { backgroundColor: '#fff', border: '1px solid #e5e0d5', borderRadius: '12px', color: '#16211c' };
const axisStyle = { fill: '#574a52', fontSize: 12 };

function EmptyAwareBarChart({ rows, color = '#7a2e6b', vertical = false }: { rows: ChartRow[]; color?: string; vertical?: boolean }) {
  return <ResponsiveContainer width="100%" height="100%">
    <BarChart data={rows} layout={vertical ? 'vertical' : 'horizontal'} margin={{ top: 16, right: vertical ? 44 : 8, bottom: 0, left: 0 }} accessibilityLayer>
      <CartesianGrid stroke="#e5e0d5" strokeDasharray="3 3" vertical={!vertical} horizontal={vertical} />
      {vertical ? <>
        <XAxis type="number" allowDecimals={false} tick={axisStyle} tickLine={false} axisLine={false} />
        <YAxis type="category" dataKey="label" width={150} tick={axisStyle} tickLine={false} axisLine={false} />
      </> : <>
        <XAxis dataKey="label" tick={axisStyle} tickLine={false} axisLine={false} interval="preserveStartEnd" minTickGap={16} />
        <YAxis allowDecimals={false} tick={axisStyle} tickLine={false} axisLine={false} width={30} />
      </>}
      <Tooltip cursor={{ fill: '#f6f2ea' }} contentStyle={tooltipStyle} itemStyle={{ color: '#16211c' }} labelStyle={{ color: '#16211c' }} formatter={value => [String(value ?? 0), vertical ? 'Count' : 'Sessions']} />
      <Bar dataKey="value" fill={color} isAnimationActive={false} radius={vertical ? [0, 8, 8, 0] : [8, 8, 0, 0]} maxBarSize={vertical ? 28 : 40}>
        {rows.map((row, index) => <Cell key={row.label} fill={index === rows.length - 1 && !vertical ? '#7a2e6b' : color} />)}
        <LabelList dataKey="value" position={vertical ? 'right' : 'top'} fill="#16211c" fontSize={12} />
      </Bar>
    </BarChart>
  </ResponsiveContainer>;
}

function shortLabel(value: string) {
  return value.length > 23 ? `${value.slice(0, 22)}…` : value;
}

export function AnalyticsCharts({ summary }: { summary: AnalyticsSummary }) {
  const dailyRows = summary.dailySessions.map(row => ({
    label: new Intl.DateTimeFormat('en-GB', { day: 'numeric', month: 'short', timeZone: 'UTC' }).format(new Date(`${row.day}T00:00:00Z`)),
    value: row.count,
    name: row.day,
  }));
  const funnelRows = [
    { label: 'Searches started', value: summary.conversion.denominator },
    { label: 'Results shown', value: summary.conversion.numerator },
    { label: 'Platforms opened', value: summary.clickThrough.numerator },
  ].filter(row => row.value > 0 || summary.conversion.denominator > 0);
  const topRows = summary.topPlatforms.map(row => ({ label: shortLabel(row.name), value: row.openings, name: row.name }));

  return <div className="tw:grid tw:min-w-0 tw:gap-5">
    <div className="tw:grid tw:min-w-0 tw:gap-5 tw:lg:grid-cols-2">
      <ChartCard id="daily-sessions-data" title="Recommendation sessions" description="Last 14 calendar days, Europe/Berlin" labelColumn="Day" valueColumn="Sessions" rows={dailyRows} chartLabel="Recommendation sessions by day">
        <EmptyAwareBarChart rows={dailyRows} color="#a884a0" />
      </ChartCard>
      <ChartCard id="discovery-funnel-data" title="Discovery funnel" description="Searches, results and outbound openings" labelColumn="Stage" valueColumn="Count" rows={funnelRows} chartLabel="Discovery funnel by stage">
        <EmptyAwareBarChart rows={funnelRows} color="#1b5a44" vertical />
      </ChartCard>
    </div>
    <ChartCard id="top-platforms-data" title="Most opened platforms" description="External destinations opened by guests" labelColumn="Platform" valueColumn="Openings" rows={topRows} chartLabel="Most opened platforms by openings">
      <EmptyAwareBarChart rows={topRows} color="#7a2e6b" vertical />
    </ChartCard>
  </div>;
}
