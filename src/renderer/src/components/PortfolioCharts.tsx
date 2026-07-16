import {
  Area,
  AreaChart,
  Cell,
  Pie,
  PieChart,
  ResponsiveContainer,
  Tooltip,
  XAxis,
  YAxis
} from 'recharts'
import { CATEGORICAL } from './ui'
import { formatCompact, formatCurrency, formatDate } from '../lib/format'
import type { HoldingSummary, PortfolioSnapshot } from '@shared/types'

function accent(): string {
  const v = getComputedStyle(document.documentElement).getPropertyValue('--c-accent').trim()
  return v ? `rgb(${v})` : '#8b5cf6'
}
function ink(token: string, fallback: string): string {
  const v = getComputedStyle(document.documentElement).getPropertyValue(token).trim()
  return v ? `rgb(${v})` : fallback
}

interface PieDatum {
  name: string
  value: number
}

/** Allocation donut. Caps at 8 slices + "Other"; fixed CVD-safe hue order. */
export function AllocationPie({
  holdings,
  currency
}: {
  holdings: HoldingSummary[]
  currency: string
}): JSX.Element {
  const positive = holdings.filter((h) => h.currentValue > 0)
  const top = positive.slice(0, 8)
  const otherValue = positive.slice(8).reduce((s, h) => s + h.currentValue, 0)
  const data: PieDatum[] = top.map((h) => ({ name: h.symbol, value: h.currentValue }))
  if (otherValue > 0) data.push({ name: 'Other', value: otherValue })

  if (!data.length) {
    return <div className="flex h-[240px] items-center justify-center text-xs text-muted">No holdings yet</div>
  }

  return (
    <ResponsiveContainer width="100%" height={240}>
      <PieChart>
        <Pie data={data} dataKey="value" nameKey="name" cx="50%" cy="50%" innerRadius={58} outerRadius={92} paddingAngle={2} stroke="rgb(var(--c-surface))" strokeWidth={2}>
          {data.map((d, i) => (
            <Cell key={d.name} fill={d.name === 'Other' ? '#999999' : CATEGORICAL[i % CATEGORICAL.length]} />
          ))}
        </Pie>
        <Tooltip
          contentStyle={{
            background: ink('--c-surface-2', '#1c1c2a'),
            border: `1px solid ${ink('--c-border', '#2e2e40')}`,
            borderRadius: 12,
            color: ink('--c-text', '#fff'),
            fontSize: 12
          }}
          formatter={(v: number, n) => [formatCurrency(v, currency), n]}
        />
      </PieChart>
    </ResponsiveContainer>
  )
}

/** Portfolio value over time from stored snapshots. Single-series area. */
export function PerformanceChart({
  snapshots,
  currency,
  height = 240
}: {
  snapshots: PortfolioSnapshot[]
  currency: string
  height?: number
}): JSX.Element {
  if (snapshots.length < 2) {
    return (
      <div className="flex items-center justify-center text-xs text-muted" style={{ height }}>
        Take snapshots over time to chart performance
      </div>
    )
  }
  const data = snapshots.map((s) => ({ t: s.timestamp, value: s.totalValue, cost: s.totalCost }))
  const c = accent()
  return (
    <ResponsiveContainer width="100%" height={height}>
      <AreaChart data={data} margin={{ top: 8, right: 8, left: 8, bottom: 0 }}>
        <defs>
          <linearGradient id="perf" x1="0" y1="0" x2="0" y2="1">
            <stop offset="0%" stopColor={c} stopOpacity={0.35} />
            <stop offset="100%" stopColor={c} stopOpacity={0.02} />
          </linearGradient>
        </defs>
        <XAxis
          dataKey="t"
          tickFormatter={(t) => formatDate(t)}
          tick={{ fontSize: 11, fill: ink('--c-muted', '#888') }}
          axisLine={false}
          tickLine={false}
          minTickGap={40}
        />
        <YAxis
          tickFormatter={(v) => formatCompact(v)}
          tick={{ fontSize: 11, fill: ink('--c-muted', '#888') }}
          axisLine={false}
          tickLine={false}
          width={52}
        />
        <Tooltip
          contentStyle={{
            background: ink('--c-surface-2', '#1c1c2a'),
            border: `1px solid ${ink('--c-border', '#2e2e40')}`,
            borderRadius: 12,
            color: ink('--c-text', '#fff'),
            fontSize: 12
          }}
          labelFormatter={(t) => formatDate(Number(t), true)}
          formatter={(v: number) => [formatCurrency(v, currency), 'Value']}
        />
        <Area type="monotone" dataKey="value" stroke={c} strokeWidth={2} fill="url(#perf)" />
      </AreaChart>
    </ResponsiveContainer>
  )
}
