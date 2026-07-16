import { useEffect, useMemo, useState } from 'react'
import { useNavigate } from 'react-router-dom'
import { clsx } from 'clsx'
import { LayoutGrid, TrendingUp, TrendingDown, Flame, ArrowUpRight } from 'lucide-react'
import { api } from '../lib/api'
import { useAsync } from '../lib/hooks'
import { useSettings } from '../store/settings'
import { PageHeader } from '../components/PageHeader'
import { Sparkline } from '../components/Sparkline'
import { Change, CoinAvatar, Card, Modal, Segmented, Toggle, EmptyState } from '../components/ui'
import { formatCompact, formatCurrency, formatPercent } from '../lib/format'
import {
  DASHBOARD_WIDGETS,
  DEFAULT_DASHBOARD_LAYOUT,
  type DashboardWidgetConfig,
  type DashboardWidgetId
} from '@shared/constants'
import type { Coin } from '@shared/types'

const SIZE_SPAN: Record<DashboardWidgetConfig['size'], string> = {
  sm: 'col-span-6 md:col-span-3 xl:col-span-2',
  md: 'col-span-6 xl:col-span-3',
  lg: 'col-span-6'
}

export default function Dashboard(): JSX.Element {
  const { settings } = useSettings()
  const vs = settings.baseCurrency
  const [layout, setLayout] = useState<DashboardWidgetConfig[]>(DEFAULT_DASHBOARD_LAYOUT)
  const [customizing, setCustomizing] = useState(false)

  useEffect(() => {
    void api.settings.getDashboardLayout().then((l) => {
      if (Array.isArray(l) && l.length) setLayout(l as DashboardWidgetConfig[])
    })
  }, [])

  const poll = settings.refreshIntervalSec * 1000
  const markets = useAsync(() => api.market.getMarkets({ vsCurrency: vs, perPage: 100, sparkline: true }), [vs], { pollMs: poll })
  const global = useAsync(() => api.market.getGlobal(), [vs], { pollMs: poll })
  const fearGreed = useAsync(() => api.market.getFearGreed(), [], { pollMs: poll })
  const trending = useAsync(() => api.market.getTrending(), [], { pollMs: poll })
  const holdings = useAsync(() => api.portfolio.getAllHoldings(vs), [vs], { pollMs: poll })
  const news = useAsync(() => api.news.get('all', false), [], { pollMs: poll * 4 })

  const coins = markets.data ?? []
  const gainers = useMemo(
    () => [...coins].filter((c) => c.priceChangePercentage24h != null).sort((a, b) => (b.priceChangePercentage24h ?? 0) - (a.priceChangePercentage24h ?? 0)).slice(0, 5),
    [coins]
  )
  const losers = useMemo(
    () => [...coins].filter((c) => c.priceChangePercentage24h != null).sort((a, b) => (a.priceChangePercentage24h ?? 0) - (b.priceChangePercentage24h ?? 0)).slice(0, 5),
    [coins]
  )

  const saveLayout = (next: DashboardWidgetConfig[]): void => {
    setLayout(next)
    void api.settings.setDashboardLayout(next)
  }

  const visible = layout.filter((w) => w.visible).sort((a, b) => a.order - b.order)

  const portfolioValue = (holdings.data ?? []).reduce((s, h) => s + h.currentValue, 0)
  const portfolioCost = (holdings.data ?? []).reduce((s, h) => s + h.costBasis, 0)
  const portfolioPnl = portfolioValue - portfolioCost

  const render = (id: DashboardWidgetId): JSX.Element | null => {
    switch (id) {
      case 'portfolio':
        return (
          <WidgetCard title="Portfolio Summary" to="/portfolio">
            <div className="flex items-end justify-between">
              <div>
                <div className="text-2xl font-semibold tabular-nums text-text">{formatCurrency(portfolioValue, vs)}</div>
                <div className={clsx('text-sm', portfolioPnl >= 0 ? 'text-up' : 'text-down')}>
                  {formatCurrency(portfolioPnl, vs)} ({portfolioCost > 0 ? formatPercent((portfolioPnl / portfolioCost) * 100) : '—'}) all-time
                </div>
              </div>
              <div className="text-right text-xs text-muted">
                {(holdings.data ?? []).length} assets<br />held
              </div>
            </div>
            {portfolioValue === 0 && (
              <p className="mt-3 text-xs text-muted">Add transactions in the Portfolio tab to track P&amp;L here.</p>
            )}
          </WidgetCard>
        )
      case 'fearGreed':
        return <FearGreedWidget />
      case 'global':
        return (
          <StatWidget
            title="Global Market Cap"
            value={formatCurrency(global.data?.totalMarketCap ?? 0, vs, { compact: true })}
            change={global.data?.marketCapChangePercentage24h}
          />
        )
      case 'volume':
        return (
          <StatWidget title="24h Volume" value={formatCurrency(global.data?.totalVolume ?? 0, vs, { compact: true })} />
        )
      case 'dominance':
        return (
          <Card>
            <div className="text-xs font-medium uppercase tracking-wide text-muted">Dominance</div>
            <div className="mt-2 space-y-2">
              <DomBar label="BTC" pct={global.data?.btcDominance ?? 0} />
              <DomBar label="ETH" pct={global.data?.ethDominance ?? 0} />
            </div>
          </Card>
        )
      case 'market':
        return (
          <WidgetCard title="Market Overview" to="/market">
            <MiniCoinList coins={coins.slice(0, 6)} vs={vs} />
          </WidgetCard>
        )
      case 'trending':
        return (
          <WidgetCard title="Trending" to="/market" icon={<Flame size={14} className="text-warn" />}>
            <div className="space-y-1.5">
              {(trending.data ?? []).slice(0, 6).map((t) => (
                <CoinLine key={t.id} id={t.id} img={t.thumb} name={t.name} symbol={t.symbol} right={t.marketCapRank ? `#${t.marketCapRank}` : ''} />
              ))}
            </div>
          </WidgetCard>
        )
      case 'gainers':
        return (
          <WidgetCard title="Top Gainers" icon={<TrendingUp size={14} className="text-up" />}>
            <ChangeList coins={gainers} vs={vs} />
          </WidgetCard>
        )
      case 'losers':
        return (
          <WidgetCard title="Top Losers" icon={<TrendingDown size={14} className="text-down" />}>
            <ChangeList coins={losers} vs={vs} />
          </WidgetCard>
        )
      case 'watchlist':
        return <WatchlistWidget vs={vs} />
      case 'news':
        return (
          <WidgetCard title="Latest News" to="/news">
            <div className="space-y-2">
              {(news.data ?? []).slice(0, 5).map((n) => (
                <button
                  key={n.id}
                  onClick={() => api.app.openExternal(n.link)}
                  className="block w-full text-left text-sm text-text hover:text-accent"
                >
                  <span className="line-clamp-1">{n.title}</span>
                  <span className="text-xs text-muted">{n.source}</span>
                </button>
              ))}
            </div>
          </WidgetCard>
        )
      default:
        return null
    }
  }

  return (
    <div>
      <PageHeader
        title="Dashboard"
        subtitle="Your market at a glance"
        actions={
          <button className="btn-outline" onClick={() => setCustomizing(true)}>
            <LayoutGrid size={16} /> Customize
          </button>
        }
      />

      <div className="grid grid-cols-6 gap-3">
        {visible.map((w) => {
          const el = render(w.id)
          if (!el) return null
          return (
            <div key={w.id} className={SIZE_SPAN[w.size]}>
              {el}
            </div>
          )
        })}
      </div>

      <CustomizeModal open={customizing} onClose={() => setCustomizing(false)} layout={layout} onSave={saveLayout} />
    </div>
  )
}

/* ------------------------------- widgets ------------------------------- */

function WidgetCard({
  title,
  to,
  icon,
  children
}: {
  title: string
  to?: string
  icon?: JSX.Element
  children: React.ReactNode
}): JSX.Element {
  const navigate = useNavigate()
  return (
    <Card className="h-full">
      <div className="mb-3 flex items-center justify-between">
        <div className="flex items-center gap-1.5 text-sm font-semibold text-text">
          {icon} {title}
        </div>
        {to && (
          <button onClick={() => navigate(to)} className="text-muted hover:text-accent">
            <ArrowUpRight size={16} />
          </button>
        )}
      </div>
      {children}
    </Card>
  )
}

function StatWidget({ title, value, change }: { title: string; value: string; change?: number | null }): JSX.Element {
  return (
    <Card className="h-full">
      <div className="text-xs font-medium uppercase tracking-wide text-muted">{title}</div>
      <div className="mt-2 text-xl font-semibold tabular-nums text-text">{value}</div>
      {change !== undefined && <Change value={change} className="text-sm" />}
    </Card>
  )
}

function DomBar({ label, pct }: { label: string; pct: number }): JSX.Element {
  return (
    <div>
      <div className="mb-0.5 flex justify-between text-xs">
        <span className="font-medium text-text">{label}</span>
        <span className="tabular-nums text-muted">{pct.toFixed(1)}%</span>
      </div>
      <div className="h-2 overflow-hidden rounded-full bg-surface-3">
        <div className="h-full rounded-full bg-accent" style={{ width: `${Math.min(pct, 100)}%` }} />
      </div>
    </div>
  )
}

function CoinLine({
  id,
  img,
  name,
  symbol,
  right
}: {
  id: string
  img: string
  name: string
  symbol: string
  right?: string
}): JSX.Element {
  const navigate = useNavigate()
  return (
    <button onClick={() => navigate(`/market/${id}`)} className="flex w-full items-center gap-2 rounded-lg px-1 py-1 hover:bg-surface-2">
      <CoinAvatar src={img} symbol={symbol} size={20} />
      <span className="truncate text-sm text-text">{name}</span>
      <span className="ml-auto text-xs text-muted">{right}</span>
    </button>
  )
}

function MiniCoinList({ coins, vs }: { coins: Coin[]; vs: string }): JSX.Element {
  const navigate = useNavigate()
  return (
    <div className="space-y-1">
      {coins.map((c) => (
        <button
          key={c.id}
          onClick={() => navigate(`/market/${c.id}`)}
          className="flex w-full items-center gap-2 rounded-lg px-1 py-1.5 hover:bg-surface-2"
        >
          <CoinAvatar src={c.image} symbol={c.symbol} size={22} />
          <span className="text-sm font-medium text-text">{c.symbol}</span>
          <Sparkline data={c.sparkline7d} width={64} height={22} />
          <span className="ml-auto text-sm tabular-nums text-text">{formatCurrency(c.currentPrice, vs)}</span>
          <span className="w-16 text-right">
            <Change value={c.priceChangePercentage24h} />
          </span>
        </button>
      ))}
    </div>
  )
}

function ChangeList({ coins, vs }: { coins: Coin[]; vs: string }): JSX.Element {
  const navigate = useNavigate()
  return (
    <div className="space-y-1.5">
      {coins.map((c) => (
        <button key={c.id} onClick={() => navigate(`/market/${c.id}`)} className="flex w-full items-center gap-2 rounded-lg px-1 py-1 hover:bg-surface-2">
          <CoinAvatar src={c.image} symbol={c.symbol} size={20} />
          <span className="text-sm text-text">{c.symbol}</span>
          <span className="ml-auto text-xs tabular-nums text-muted">{formatCurrency(c.currentPrice, vs)}</span>
          <span className="w-16 text-right">
            <Change value={c.priceChangePercentage24h} />
          </span>
        </button>
      ))}
      {!coins.length && <p className="py-4 text-center text-xs text-muted">Loading…</p>}
    </div>
  )
}

function FearGreedWidget(): JSX.Element {
  const { data } = useAsync(() => api.market.getFearGreed(), [])
  const value = data?.value ?? 0
  const hue = value * 1.2 // 0 red -> 120 green
  return (
    <Card className="h-full">
      <div className="text-xs font-medium uppercase tracking-wide text-muted">Fear &amp; Greed</div>
      <div className="mt-2 flex items-center gap-3">
        <div
          className="flex h-16 w-16 items-center justify-center rounded-full text-lg font-bold text-white"
          style={{ background: `conic-gradient(hsl(${hue} 70% 45%) ${value}%, rgb(var(--c-surface-3)) 0)` }}
        >
          <div className="flex h-12 w-12 items-center justify-center rounded-full bg-surface tabular-nums">{value || '—'}</div>
        </div>
        <div>
          <div className="text-sm font-semibold text-text">{data?.classification ?? 'Unavailable'}</div>
          {data?.previous && <div className="text-xs text-muted">Prev: {data.previous.value} · {data.previous.classification}</div>}
        </div>
      </div>
    </Card>
  )
}

function WatchlistWidget({ vs }: { vs: string }): JSX.Element {
  const { data: coins } = useAsync(async () => {
    const lists = await api.watchlist.list()
    if (!lists.length) return []
    const items = await api.watchlist.listItems(lists[0].id)
    if (!items.length) return []
    return api.market.getMarkets({ ids: items.map((i) => i.coinId), vsCurrency: vs, sparkline: false })
  }, [vs])

  return (
    <WidgetCard title="Watchlist" to="/watchlists">
      {coins && coins.length ? (
        <ChangeList coins={coins.slice(0, 6)} vs={vs} />
      ) : (
        <p className="py-4 text-center text-xs text-muted">Add coins to your watchlist to see them here.</p>
      )}
    </WidgetCard>
  )
}

/* ---------------------------- customization ---------------------------- */

function CustomizeModal({
  open,
  onClose,
  layout,
  onSave
}: {
  open: boolean
  onClose: () => void
  layout: DashboardWidgetConfig[]
  onSave: (l: DashboardWidgetConfig[]) => void
}): JSX.Element {
  const [draft, setDraft] = useState(layout)
  useEffect(() => setDraft(layout), [layout, open])

  const move = (idx: number, dir: -1 | 1): void => {
    const next = [...draft].sort((a, b) => a.order - b.order)
    const target = idx + dir
    if (target < 0 || target >= next.length) return
    ;[next[idx], next[target]] = [next[target], next[idx]]
    setDraft(next.map((w, i) => ({ ...w, order: i })))
  }

  const ordered = [...draft].sort((a, b) => a.order - b.order)
  const titleFor = (id: string): string => DASHBOARD_WIDGETS.find((w) => w.id === id)?.title ?? id

  return (
    <Modal open={open} onClose={onClose} title="Customize dashboard" width="max-w-lg">
      <div className="max-h-[60vh] space-y-1.5 overflow-y-auto">
        {ordered.map((w, i) => (
          <div key={w.id} className="flex items-center gap-2 rounded-xl border border-border bg-surface-2 px-3 py-2">
            <div className="flex flex-col">
              <button className="text-muted hover:text-text disabled:opacity-30" disabled={i === 0} onClick={() => move(i, -1)}>▲</button>
              <button className="text-muted hover:text-text disabled:opacity-30" disabled={i === ordered.length - 1} onClick={() => move(i, 1)}>▼</button>
            </div>
            <span className="flex-1 text-sm text-text">{titleFor(w.id)}</span>
            <Segmented
              options={[
                { value: 'sm', label: 'S' },
                { value: 'md', label: 'M' },
                { value: 'lg', label: 'L' }
              ]}
              value={w.size}
              onChange={(size) => setDraft((d) => d.map((x) => (x.id === w.id ? { ...x, size } : x)))}
            />
            <Toggle checked={w.visible} onChange={(visible) => setDraft((d) => d.map((x) => (x.id === w.id ? { ...x, visible } : x)))} />
          </div>
        ))}
      </div>
      <div className="mt-4 flex justify-end gap-2">
        <button className="btn-outline" onClick={() => setDraft(DEFAULT_DASHBOARD_LAYOUT)}>Reset</button>
        <button
          className="btn-primary"
          onClick={() => {
            onSave(draft)
            onClose()
          }}
        >
          Save layout
        </button>
      </div>
    </Modal>
  )
}
