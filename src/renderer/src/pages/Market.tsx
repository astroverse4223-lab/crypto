import { useMemo, useState } from 'react'
import { ChevronLeft, ChevronRight, Search } from 'lucide-react'
import { clsx } from 'clsx'
import { api } from '../lib/api'
import { useAsync } from '../lib/hooks'
import { useSettings } from '../store/settings'
import { PageHeader } from '../components/PageHeader'
import { MarketTable } from '../components/MarketTable'
import { COIN_CATEGORY_FILTERS } from '@shared/constants'

export default function Market(): JSX.Element {
  const { settings } = useSettings()
  const [category, setCategory] = useState('')
  const [page, setPage] = useState(1)
  const [query, setQuery] = useState('')

  const { data: coins, loading, error } = useAsync(
    () =>
      api.market.getMarkets({
        vsCurrency: settings.baseCurrency,
        category: category || undefined,
        page,
        perPage: 100,
        sparkline: settings.showSparklines
      }),
    [settings.baseCurrency, category, page, settings.showSparklines],
    { pollMs: settings.refreshIntervalSec * 1000 }
  )

  const filtered = useMemo(() => {
    if (!coins) return []
    const q = query.trim().toLowerCase()
    if (!q) return coins
    return coins.filter((c) => c.name.toLowerCase().includes(q) || c.symbol.toLowerCase().includes(q))
  }, [coins, query])

  return (
    <div>
      <PageHeader title="Market Explorer" subtitle="Live prices across the market — click any coin for charts & details." />

      <div className="mb-4 flex flex-wrap items-center gap-2">
        <div className="flex items-center gap-2 rounded-xl border border-border bg-surface-2 px-3">
          <Search size={15} className="text-muted" />
          <input
            value={query}
            onChange={(e) => setQuery(e.target.value)}
            placeholder="Filter loaded coins…"
            className="w-52 bg-transparent py-2 text-sm text-text outline-none placeholder:text-muted"
          />
        </div>
        <div className="flex flex-wrap gap-1.5">
          {COIN_CATEGORY_FILTERS.map((c) => (
            <button
              key={c.id || 'all'}
              onClick={() => {
                setCategory(c.id)
                setPage(1)
              }}
              className={clsx(
                'chip transition-colors',
                category === c.id ? 'border-accent bg-accent text-accent-fg' : 'hover:text-text'
              )}
            >
              {c.label}
            </button>
          ))}
        </div>
      </div>

      {error && (
        <div className="mb-3 rounded-xl border border-down/30 bg-down/10 px-4 py-2 text-sm text-down">
          Failed to load market data: {error}. Showing the last cached data if available.
        </div>
      )}

      <div className="card p-3">
        <MarketTable coins={filtered} loading={loading} showSparkline={settings.showSparklines} />
      </div>

      <div className="mt-4 flex items-center justify-center gap-3">
        <button className="btn-outline" disabled={page <= 1} onClick={() => setPage((p) => Math.max(1, p - 1))}>
          <ChevronLeft size={16} /> Prev
        </button>
        <span className="text-sm text-muted">Page {page}</span>
        <button className="btn-outline" disabled={page >= 20} onClick={() => setPage((p) => p + 1)}>
          Next <ChevronRight size={16} />
        </button>
      </div>
    </div>
  )
}
