import { useEffect, useState } from 'react'
import { Plus, Download, Camera, Trash2, Pencil, FolderPlus } from 'lucide-react'
import { clsx } from 'clsx'
import { api } from '../lib/api'
import { useAsync } from '../lib/hooks'
import { useSettings } from '../store/settings'
import { useUi } from '../store/ui'
import { PageHeader } from '../components/PageHeader'
import { AllocationPie, PerformanceChart } from '../components/PortfolioCharts'
import { CoinPicker, type PickedCoin } from '../components/CoinPicker'
import { Card, Change, CoinAvatar, EmptyState, Modal, StatTile } from '../components/ui'
import { formatCurrency, formatDate, formatNumber } from '../lib/format'
import type { Portfolio, PortfolioSummary, Transaction, TransactionType } from '@shared/types'

export default function PortfolioPage(): JSX.Element {
  const { settings } = useSettings()
  const { pushToast } = useUi()
  const vs = settings.baseCurrency
  const [portfolios, setPortfolios] = useState<Portfolio[]>([])
  const [selected, setSelected] = useState<number | null>(null)
  const [txModal, setTxModal] = useState<{ open: boolean; edit?: Transaction }>({ open: false })
  const [newPortfolio, setNewPortfolio] = useState(false)

  const loadPortfolios = async (keep?: number): Promise<void> => {
    const list = await api.portfolio.list()
    setPortfolios(list)
    setSelected((cur) => keep ?? cur ?? list[0]?.id ?? null)
  }
  useEffect(() => {
    void loadPortfolios()
  }, [])

  const summary = useAsync<PortfolioSummary | null>(
    () => (selected ? api.portfolio.getSummary(selected, vs) : Promise.resolve(null)),
    [selected, vs],
    { pollMs: settings.refreshIntervalSec * 1000, enabled: selected != null }
  )
  const snapshots = useAsync(() => (selected ? api.portfolio.listSnapshots(selected) : Promise.resolve([])), [selected])
  const txs = useAsync(() => (selected ? api.portfolio.listTransactions(selected) : Promise.resolve([])), [selected])

  const s = summary.data

  const exportCsv = async (): Promise<void> => {
    if (!selected) return
    const res = await api.portfolio.exportCsv(selected)
    if (res.ok && res.data) {
      const blob = new Blob([res.data], { type: 'text/csv' })
      const url = URL.createObjectURL(blob)
      const a = document.createElement('a')
      a.href = url
      a.download = `portfolio-${selected}.csv`
      a.click()
      URL.revokeObjectURL(url)
    }
  }

  const takeSnapshot = async (): Promise<void> => {
    if (!selected) return
    await api.portfolio.snapshot(selected, vs)
    snapshots.refetch()
    pushToast({ kind: 'success', title: 'Snapshot saved', message: 'Portfolio value recorded' })
  }

  const removePortfolio = async (): Promise<void> => {
    if (!selected || portfolios.length <= 1) return
    await api.portfolio.remove(selected)
    await loadPortfolios(portfolios.find((p) => p.id !== selected)?.id)
  }

  const afterTx = (): void => {
    setTxModal({ open: false })
    summary.refetch()
    txs.refetch()
  }

  return (
    <div>
      <PageHeader
        title="Portfolio"
        subtitle="Track holdings, cost basis and profit / loss"
        actions={
          <>
            <select
              value={selected ?? ''}
              onChange={(e) => setSelected(Number(e.target.value))}
              className="input w-44 cursor-pointer"
            >
              {portfolios.map((p) => (
                <option key={p.id} value={p.id}>
                  {p.name}
                </option>
              ))}
            </select>
            <button className="btn-ghost h-9 w-9 !p-0" title="New portfolio" onClick={() => setNewPortfolio(true)}>
              <FolderPlus size={17} />
            </button>
            <button className="btn-outline" onClick={takeSnapshot}>
              <Camera size={16} /> Snapshot
            </button>
            <button className="btn-outline" onClick={exportCsv}>
              <Download size={16} /> CSV
            </button>
            <button className="btn-primary" onClick={() => setTxModal({ open: true })}>
              <Plus size={16} /> Transaction
            </button>
          </>
        }
      />

      <div className="mb-4 grid grid-cols-2 gap-3 lg:grid-cols-4">
        <StatTile label="Total Value" value={formatCurrency(s?.totalValue ?? 0, vs)} change={s?.change24hPct} hint="24h change" />
        <StatTile
          label="Unrealized P&L"
          value={<span className={clsx(s && s.totalUnrealizedPnl >= 0 ? 'text-up' : 'text-down')}>{formatCurrency(s?.totalUnrealizedPnl ?? 0, vs)}</span>}
          change={s?.totalUnrealizedPnlPct}
        />
        <StatTile
          label="Realized P&L"
          value={<span className={clsx(s && s.totalRealizedPnl >= 0 ? 'text-up' : 'text-down')}>{formatCurrency(s?.totalRealizedPnl ?? 0, vs)}</span>}
        />
        <StatTile label="Cost Basis" value={formatCurrency(s?.totalCost ?? 0, vs)} hint="Invested (open positions)" />
      </div>

      <div className="mb-4 grid grid-cols-1 gap-3 lg:grid-cols-2">
        <Card>
          <h2 className="mb-2 text-sm font-semibold text-text">Allocation</h2>
          <AllocationPie holdings={s?.holdings ?? []} currency={vs} />
        </Card>
        <Card>
          <h2 className="mb-2 text-sm font-semibold text-text">Performance</h2>
          <PerformanceChart snapshots={snapshots.data ?? []} currency={vs} />
        </Card>
      </div>

      <Card className="mb-4">
        <h2 className="mb-3 text-sm font-semibold text-text">Holdings</h2>
        {s && s.holdings.filter((h) => h.quantity > 0).length ? (
          <div className="overflow-x-auto">
            <table className="w-full min-w-[720px] text-sm">
              <thead>
                <tr className="border-b border-border text-left text-xs uppercase tracking-wide text-muted">
                  <th className="py-2 pr-2 font-medium">Asset</th>
                  <th className="py-2 pr-2 text-right font-medium">Qty</th>
                  <th className="py-2 pr-2 text-right font-medium">Avg Cost</th>
                  <th className="py-2 pr-2 text-right font-medium">Price</th>
                  <th className="py-2 pr-2 text-right font-medium">Value</th>
                  <th className="py-2 pr-2 text-right font-medium">P&L</th>
                  <th className="py-2 pr-2 text-right font-medium">Alloc</th>
                </tr>
              </thead>
              <tbody>
                {s.holdings.filter((h) => h.quantity > 0).map((h) => (
                  <tr key={h.coinId} className="border-b border-border/60">
                    <td className="py-2.5 pr-2">
                      <div className="flex items-center gap-2">
                        <CoinAvatar src={h.image} symbol={h.symbol} size={22} />
                        <span className="font-medium text-text">{h.symbol}</span>
                      </div>
                    </td>
                    <td className="py-2.5 pr-2 text-right tabular-nums text-muted">{formatNumber(h.quantity, 6)}</td>
                    <td className="py-2.5 pr-2 text-right tabular-nums text-muted">{formatCurrency(h.avgCost, vs)}</td>
                    <td className="py-2.5 pr-2 text-right tabular-nums text-text">{formatCurrency(h.currentPrice, vs)}</td>
                    <td className="py-2.5 pr-2 text-right tabular-nums text-text">{formatCurrency(h.currentValue, vs)}</td>
                    <td className="py-2.5 pr-2 text-right">
                      <div className={clsx('tabular-nums', h.unrealizedPnl >= 0 ? 'text-up' : 'text-down')}>
                        {formatCurrency(h.unrealizedPnl, vs)}
                      </div>
                      <Change value={h.unrealizedPnlPct} className="text-xs" />
                    </td>
                    <td className="py-2.5 pr-2 text-right tabular-nums text-muted">{h.allocationPct.toFixed(1)}%</td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        ) : (
          <EmptyState
            title="No holdings yet"
            message="Add a buy transaction to start tracking this portfolio."
            action={
              <button className="btn-primary" onClick={() => setTxModal({ open: true })}>
                <Plus size={16} /> Add transaction
              </button>
            }
          />
        )}
      </Card>

      <Card>
        <div className="mb-3 flex items-center justify-between">
          <h2 className="text-sm font-semibold text-text">Transactions</h2>
          {portfolios.length > 1 && (
            <button className="btn-ghost text-down" onClick={removePortfolio}>
              <Trash2 size={15} /> Delete portfolio
            </button>
          )}
        </div>
        {txs.data && txs.data.length ? (
          <div className="overflow-x-auto">
            <table className="w-full min-w-[720px] text-sm">
              <thead>
                <tr className="border-b border-border text-left text-xs uppercase tracking-wide text-muted">
                  <th className="py-2 pr-2 font-medium">Date</th>
                  <th className="py-2 pr-2 font-medium">Type</th>
                  <th className="py-2 pr-2 font-medium">Asset</th>
                  <th className="py-2 pr-2 text-right font-medium">Qty</th>
                  <th className="py-2 pr-2 text-right font-medium">Price</th>
                  <th className="py-2 pr-2 text-right font-medium">Total</th>
                  <th className="py-2 pr-2"></th>
                </tr>
              </thead>
              <tbody>
                {txs.data.map((t) => (
                  <tr key={t.id} className="border-b border-border/60">
                    <td className="py-2 pr-2 text-muted">{formatDate(t.timestamp)}</td>
                    <td className="py-2 pr-2">
                      <span className={clsx('chip', t.type.includes('in') || t.type === 'buy' ? 'text-up' : 'text-down')}>
                        {t.type.replace('_', ' ')}
                      </span>
                    </td>
                    <td className="py-2 pr-2 font-medium text-text">{t.symbol}</td>
                    <td className="py-2 pr-2 text-right tabular-nums text-muted">{formatNumber(t.quantity, 6)}</td>
                    <td className="py-2 pr-2 text-right tabular-nums text-muted">{formatCurrency(t.pricePerCoin, vs)}</td>
                    <td className="py-2 pr-2 text-right tabular-nums text-text">{formatCurrency(t.quantity * t.pricePerCoin, vs)}</td>
                    <td className="py-2 pr-2 text-right">
                      <div className="flex justify-end gap-1">
                        <button className="btn-ghost h-7 w-7 !p-0" onClick={() => setTxModal({ open: true, edit: t })}>
                          <Pencil size={14} />
                        </button>
                        <button
                          className="btn-ghost h-7 w-7 !p-0 text-down"
                          onClick={async () => {
                            await api.portfolio.removeTransaction(t.id)
                            afterTx()
                          }}
                        >
                          <Trash2 size={14} />
                        </button>
                      </div>
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        ) : (
          <p className="py-6 text-center text-sm text-muted">No transactions recorded.</p>
        )}
      </Card>

      {selected && (
        <TransactionModal
          state={txModal}
          portfolioId={selected}
          currency={vs}
          onClose={() => setTxModal({ open: false })}
          onSaved={afterTx}
        />
      )}

      <NewPortfolioModal
        open={newPortfolio}
        currency={vs}
        onClose={() => setNewPortfolio(false)}
        onCreated={async (p) => {
          setNewPortfolio(false)
          await loadPortfolios(p.id)
        }}
      />
    </div>
  )
}

function NewPortfolioModal({
  open,
  currency,
  onClose,
  onCreated
}: {
  open: boolean
  currency: string
  onClose: () => void
  onCreated: (p: Portfolio) => void
}): JSX.Element {
  const [name, setName] = useState('')
  return (
    <Modal open={open} onClose={onClose} title="New portfolio" width="max-w-sm">
      <input value={name} onChange={(e) => setName(e.target.value)} placeholder="Portfolio name" className="input" autoFocus />
      <button
        className="btn-primary mt-4 w-full"
        disabled={!name.trim()}
        onClick={async () => {
          const p = await api.portfolio.create(name.trim(), currency)
          setName('')
          onCreated(p)
        }}
      >
        Create
      </button>
    </Modal>
  )
}

const TX_TYPES: { value: TransactionType; label: string }[] = [
  { value: 'buy', label: 'Buy' },
  { value: 'sell', label: 'Sell' },
  { value: 'transfer_in', label: 'Transfer In' },
  { value: 'transfer_out', label: 'Transfer Out' }
]

function TransactionModal({
  state,
  portfolioId,
  currency,
  onClose,
  onSaved
}: {
  state: { open: boolean; edit?: Transaction }
  portfolioId: number
  currency: string
  onClose: () => void
  onSaved: () => void
}): JSX.Element {
  const edit = state.edit
  const [coin, setCoin] = useState<PickedCoin | null>(null)
  const [type, setType] = useState<TransactionType>('buy')
  const [quantity, setQuantity] = useState('')
  const [price, setPrice] = useState('')
  const [fee, setFee] = useState('0')
  const [date, setDate] = useState(new Date().toISOString().slice(0, 10))
  const [notes, setNotes] = useState('')
  const [tags, setTags] = useState('')

  useEffect(() => {
    if (state.open) {
      if (edit) {
        setCoin({ id: edit.coinId, symbol: edit.symbol })
        setType(edit.type)
        setQuantity(String(edit.quantity))
        setPrice(String(edit.pricePerCoin))
        setFee(String(edit.fee))
        setDate(new Date(edit.timestamp).toISOString().slice(0, 10))
        setNotes(edit.notes ?? '')
        setTags(edit.tags ?? '')
      } else {
        setCoin(null)
        setType('buy')
        setQuantity('')
        setPrice('')
        setFee('0')
        setDate(new Date().toISOString().slice(0, 10))
        setNotes('')
        setTags('')
      }
    }
  }, [state.open, edit])

  const save = async (): Promise<void> => {
    if (!coin || !Number(quantity)) return
    const payload = {
      portfolioId,
      coinId: coin.id,
      symbol: coin.symbol,
      type,
      quantity: Number(quantity),
      pricePerCoin: Number(price) || 0,
      fee: Number(fee) || 0,
      timestamp: new Date(date).getTime(),
      notes: notes || null,
      tags: tags || null
    }
    if (edit) await api.portfolio.updateTransaction(edit.id, payload)
    else await api.portfolio.addTransaction(payload)
    onSaved()
  }

  return (
    <Modal open={state.open} onClose={onClose} title={edit ? 'Edit transaction' : 'Add transaction'}>
      <div className="space-y-3">
        <div>
          <label className="mb-1 block text-xs text-muted">Asset</label>
          <CoinPicker value={coin} onSelect={setCoin} />
        </div>
        <div className="grid grid-cols-2 gap-3">
          <div>
            <label className="mb-1 block text-xs text-muted">Type</label>
            <select value={type} onChange={(e) => setType(e.target.value as TransactionType)} className="input">
              {TX_TYPES.map((t) => (
                <option key={t.value} value={t.value}>
                  {t.label}
                </option>
              ))}
            </select>
          </div>
          <div>
            <label className="mb-1 block text-xs text-muted">Date</label>
            <input type="date" value={date} onChange={(e) => setDate(e.target.value)} className="input" />
          </div>
          <div>
            <label className="mb-1 block text-xs text-muted">Quantity</label>
            <input value={quantity} onChange={(e) => setQuantity(e.target.value)} placeholder="0.00" className="input tabular-nums" />
          </div>
          <div>
            <label className="mb-1 block text-xs text-muted">Price / coin ({currency.toUpperCase()})</label>
            <input value={price} onChange={(e) => setPrice(e.target.value)} placeholder="0.00" className="input tabular-nums" />
          </div>
          <div>
            <label className="mb-1 block text-xs text-muted">Fee ({currency.toUpperCase()})</label>
            <input value={fee} onChange={(e) => setFee(e.target.value)} className="input tabular-nums" />
          </div>
          <div>
            <label className="mb-1 block text-xs text-muted">Tags</label>
            <input value={tags} onChange={(e) => setTags(e.target.value)} placeholder="long, cold-wallet" className="input" />
          </div>
        </div>
        <div>
          <label className="mb-1 block text-xs text-muted">Notes</label>
          <textarea value={notes} onChange={(e) => setNotes(e.target.value)} rows={2} className="input resize-none" />
        </div>
        <button className="btn-primary w-full" onClick={save} disabled={!coin || !Number(quantity)}>
          {edit ? 'Save changes' : 'Add transaction'}
        </button>
      </div>
    </Modal>
  )
}
