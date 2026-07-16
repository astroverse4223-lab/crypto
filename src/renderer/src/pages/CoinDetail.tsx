import { useState } from 'react'
import { useNavigate, useParams } from 'react-router-dom'
import { ArrowLeft, Bell, ExternalLink } from 'lucide-react'
import { api } from '../lib/api'
import { useAsync } from '../lib/hooks'
import { useSettings } from '../store/settings'
import { useUi } from '../store/ui'
import { PriceChart } from '../components/PriceChart'
import { AddToWatchlist } from '../components/AddToWatchlist'
import { Change, CoinAvatar, Segmented, Spinner, Modal } from '../components/ui'
import { formatCompact, formatCurrency, formatNumber } from '../lib/format'

const RANGES = [
  { value: '1', label: '24H' },
  { value: '7', label: '7D' },
  { value: '30', label: '30D' },
  { value: '90', label: '90D' },
  { value: '365', label: '1Y' }
]

export default function CoinDetail(): JSX.Element {
  const { id = '' } = useParams()
  const navigate = useNavigate()
  const { settings } = useSettings()
  const { pushToast } = useUi()
  const cur = settings.baseCurrency
  const [days, setDays] = useState('30')
  const [type, setType] = useState<'line' | 'candles'>('candles')
  const [alertOpen, setAlertOpen] = useState(false)

  const { data: coin, loading } = useAsync(() => api.market.getCoin(id), [id])
  const { data: chart, loading: chartLoading } = useAsync(
    () => api.market.getCoinChart(id, Number(days), cur),
    [id, days, cur]
  )

  if (loading || !coin) {
    return (
      <div className="flex h-64 items-center justify-center">
        <Spinner className="h-6 w-6" />
      </div>
    )
  }

  const stats: [string, string][] = [
    ['Market Cap', formatCurrency(coin.marketCap, cur, { compact: true })],
    ['24h Volume', formatCurrency(coin.totalVolume, cur, { compact: true })],
    ['Rank', coin.marketCapRank ? `#${coin.marketCapRank}` : '—'],
    ['Circulating', coin.circulatingSupply ? formatCompact(coin.circulatingSupply) : '—'],
    ['Max Supply', coin.maxSupply ? formatCompact(coin.maxSupply) : '∞'],
    ['All-Time High', formatCurrency(coin.ath, cur)],
    ['24h High', formatCurrency(coin.high24h, cur)],
    ['24h Low', formatCurrency(coin.low24h, cur)]
  ]

  return (
    <div>
      <button onClick={() => navigate(-1)} className="btn-ghost mb-4 -ml-2">
        <ArrowLeft size={16} /> Back
      </button>

      <div className="mb-5 flex flex-wrap items-center gap-4">
        <CoinAvatar src={coin.image} symbol={coin.symbol} size={48} />
        <div>
          <div className="flex items-center gap-2">
            <h1 className="text-2xl font-semibold text-text">{coin.name}</h1>
            <span className="chip">{coin.symbol}</span>
          </div>
          <div className="mt-1 flex items-baseline gap-3">
            <span className="text-2xl font-semibold tabular-nums text-text">{formatCurrency(coin.currentPrice, cur)}</span>
            <Change value={coin.priceChangePercentage24h} className="text-base" />
          </div>
        </div>
        <div className="ml-auto flex items-center gap-2">
          <button className="btn-outline" onClick={() => setAlertOpen(true)}>
            <Bell size={16} /> Alert
          </button>
          <AddToWatchlist coinId={coin.id} symbol={coin.symbol} />
        </div>
      </div>

      <div className="card mb-5 p-4">
        <div className="mb-3 flex flex-wrap items-center justify-between gap-2">
          <Segmented options={RANGES} value={days} onChange={setDays} />
          <Segmented
            options={[
              { value: 'candles', label: 'Candles' },
              { value: 'line', label: 'Line' }
            ]}
            value={type}
            onChange={setType}
          />
        </div>
        {chartLoading && !chart ? (
          <div className="flex h-[380px] items-center justify-center">
            <Spinner className="h-6 w-6" />
          </div>
        ) : (
          <PriceChart chart={chart} type={type} themeKey={settings.theme + settings.accent} />
        )}
      </div>

      <div className="mb-5 grid grid-cols-2 gap-3 sm:grid-cols-4">
        {stats.map(([label, value]) => (
          <div key={label} className="card p-3">
            <div className="text-xs uppercase tracking-wide text-muted">{label}</div>
            <div className="mt-1 font-semibold tabular-nums text-text">{value}</div>
          </div>
        ))}
      </div>

      {coin.description && (
        <div className="card mb-5 p-5">
          <h2 className="mb-2 text-sm font-semibold text-text">About {coin.name}</h2>
          <p className="text-sm leading-relaxed text-muted line-clamp-6">
            {coin.description.replace(/<[^>]+>/g, '').slice(0, 900)}
            {coin.description.length > 900 ? '…' : ''}
          </p>
          <div className="mt-3 flex flex-wrap gap-2">
            {coin.homepage && <LinkChip label="Website" url={coin.homepage} />}
            {coin.links.twitter && <LinkChip label="Twitter / X" url={coin.links.twitter} />}
            {coin.links.reddit && <LinkChip label="Reddit" url={coin.links.reddit} />}
            {coin.links.github && <LinkChip label="GitHub" url={coin.links.github} />}
          </div>
        </div>
      )}

      <QuickAlert
        open={alertOpen}
        onClose={() => setAlertOpen(false)}
        coinId={coin.id}
        symbol={coin.symbol}
        price={coin.currentPrice}
        currency={cur}
        onCreated={() => {
          setAlertOpen(false)
          pushToast({ kind: 'success', title: 'Alert created', message: `${coin.symbol} price alert added` })
        }}
      />
    </div>
  )
}

function LinkChip({ label, url }: { label: string; url: string }): JSX.Element {
  return (
    <button className="chip hover:text-text" onClick={() => api.app.openExternal(url)}>
      {label} <ExternalLink size={12} />
    </button>
  )
}

function QuickAlert({
  open,
  onClose,
  coinId,
  symbol,
  price,
  currency,
  onCreated
}: {
  open: boolean
  onClose: () => void
  coinId: string
  symbol: string
  price: number
  currency: string
  onCreated: () => void
}): JSX.Element {
  const [kind, setKind] = useState<'price_above' | 'price_below'>('price_above')
  const [threshold, setThreshold] = useState(String(price.toFixed(2)))

  const create = async (): Promise<void> => {
    await api.alerts.create({
      coinId,
      symbol,
      kind,
      threshold: Number(threshold),
      vsCurrency: currency,
      enabled: true,
      repeat: false,
      note: null
    })
    onCreated()
  }

  return (
    <Modal open={open} onClose={onClose} title={`New alert · ${symbol}`} width="max-w-sm">
      <div className="space-y-3">
        <Segmented
          options={[
            { value: 'price_above', label: 'Price above' },
            { value: 'price_below', label: 'Price below' }
          ]}
          value={kind}
          onChange={setKind}
        />
        <div>
          <label className="mb-1 block text-xs text-muted">Target price ({currency.toUpperCase()})</label>
          <input value={threshold} onChange={(e) => setThreshold(e.target.value)} className="input tabular-nums" />
        </div>
        <button className="btn-primary w-full" onClick={create} disabled={!Number(threshold)}>
          Create alert
        </button>
      </div>
    </Modal>
  )
}
