import { useNavigate } from 'react-router-dom'
import { Sparkline } from './Sparkline'
import { AddToWatchlist } from './AddToWatchlist'
import { Change, CoinAvatar, Skeleton } from './ui'
import { formatCompact, formatCurrency } from '../lib/format'
import { useSettings } from '../store/settings'
import type { Coin } from '@shared/types'

export function MarketTable({
  coins,
  loading,
  showSparkline = true
}: {
  coins: Coin[]
  loading?: boolean
  showSparkline?: boolean
}): JSX.Element {
  const navigate = useNavigate()
  const { settings } = useSettings()
  const cur = settings.baseCurrency

  if (loading && !coins.length) {
    return (
      <div className="space-y-2">
        {Array.from({ length: 12 }).map((_, i) => (
          <Skeleton key={i} className="h-12 w-full" />
        ))}
      </div>
    )
  }

  return (
    <div className="overflow-x-auto">
      <table className="w-full min-w-[880px] border-collapse text-sm">
        <thead>
          <tr className="border-b border-border text-left text-xs uppercase tracking-wide text-muted">
            <th className="py-2 pl-2 pr-2 font-medium">#</th>
            <th className="py-2 pr-2 font-medium">Name</th>
            <th className="py-2 pr-2 text-right font-medium">Price</th>
            <th className="py-2 pr-2 text-right font-medium">24h</th>
            <th className="py-2 pr-2 text-right font-medium">7d</th>
            <th className="py-2 pr-2 text-right font-medium">Market Cap</th>
            <th className="py-2 pr-2 text-right font-medium">Volume 24h</th>
            {showSparkline && <th className="py-2 pr-2 text-right font-medium">7d Trend</th>}
            <th className="py-2 pr-2 text-right font-medium"></th>
          </tr>
        </thead>
        <tbody>
          {coins.map((c) => (
            <tr
              key={c.id}
              onClick={() => navigate(`/market/${c.id}`)}
              className="cursor-pointer border-b border-border/60 transition-colors hover:bg-surface-2"
            >
              <td className="py-2.5 pl-2 pr-2 text-muted tabular-nums">{c.marketCapRank ?? '—'}</td>
              <td className="py-2.5 pr-2">
                <div className="flex items-center gap-2.5">
                  <CoinAvatar src={c.image} symbol={c.symbol} />
                  <div className="min-w-0">
                    <div className="truncate font-medium text-text">{c.name}</div>
                    <div className="text-xs text-muted">{c.symbol}</div>
                  </div>
                </div>
              </td>
              <td className="py-2.5 pr-2 text-right font-medium tabular-nums text-text">
                {formatCurrency(c.currentPrice, cur)}
              </td>
              <td className="py-2.5 pr-2 text-right">
                <Change value={c.priceChangePercentage24h} />
              </td>
              <td className="py-2.5 pr-2 text-right">
                <Change value={c.priceChangePercentage7d} />
              </td>
              <td className="py-2.5 pr-2 text-right tabular-nums text-muted">{formatCompact(c.marketCap)}</td>
              <td className="py-2.5 pr-2 text-right tabular-nums text-muted">{formatCompact(c.totalVolume)}</td>
              {showSparkline && (
                <td className="py-2.5 pr-2">
                  <div className="flex justify-end">
                    <Sparkline data={c.sparkline7d} />
                  </div>
                </td>
              )}
              <td className="py-2.5 pr-2 text-right" onClick={(e) => e.stopPropagation()}>
                <AddToWatchlist coinId={c.id} symbol={c.symbol} compact />
              </td>
            </tr>
          ))}
        </tbody>
      </table>
    </div>
  )
}
