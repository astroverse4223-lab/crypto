import { useEffect, useState } from 'react'
import { Plus, Trash2, X } from 'lucide-react'
import { clsx } from 'clsx'
import { useNavigate } from 'react-router-dom'
import { api } from '../lib/api'
import { useAsync } from '../lib/hooks'
import { useSettings } from '../store/settings'
import { PageHeader } from '../components/PageHeader'
import { CoinPicker } from '../components/CoinPicker'
import { Card, Change, CoinAvatar, EmptyState, Modal } from '../components/ui'
import { Sparkline } from '../components/Sparkline'
import { formatCompact, formatCurrency } from '../lib/format'
import type { Watchlist, WatchlistItem } from '@shared/types'

const COLORS = ['#8b5cf6', '#3b82f6', '#10b981', '#f59e0b', '#f43f5e', '#06b6d4', '#f97316', '#d946ef']

export default function Watchlists(): JSX.Element {
  const { settings } = useSettings()
  const vs = settings.baseCurrency
  const navigate = useNavigate()
  const [lists, setLists] = useState<Watchlist[]>([])
  const [selected, setSelected] = useState<number | null>(null)
  const [items, setItems] = useState<WatchlistItem[]>([])
  const [createOpen, setCreateOpen] = useState(false)

  const loadLists = async (keep?: number): Promise<void> => {
    const l = await api.watchlist.list()
    setLists(l)
    setSelected((cur) => keep ?? cur ?? l[0]?.id ?? null)
  }
  useEffect(() => {
    void loadLists()
  }, [])

  const loadItems = async (): Promise<void> => {
    if (!selected) return setItems([])
    setItems(await api.watchlist.listItems(selected))
  }
  useEffect(() => {
    void loadItems()
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [selected])

  const prices = useAsync(
    () => (items.length ? api.market.getMarkets({ ids: items.map((i) => i.coinId), vsCurrency: vs, sparkline: settings.showSparklines }) : Promise.resolve([])),
    [items.map((i) => i.coinId).join(','), vs],
    { pollMs: settings.refreshIntervalSec * 1000 }
  )
  const priceMap = new Map((prices.data ?? []).map((c) => [c.id, c]))

  const addCoin = async (id: string, symbol: string): Promise<void> => {
    if (!selected) return
    await api.watchlist.addItem(selected, id, symbol)
    void loadItems()
  }

  const active = lists.find((l) => l.id === selected)

  return (
    <div>
      <PageHeader
        title="Watchlists"
        subtitle="Group and monitor the assets you care about"
        actions={
          <button className="btn-primary" onClick={() => setCreateOpen(true)}>
            <Plus size={16} /> New list
          </button>
        }
      />

      <div className="grid grid-cols-12 gap-4">
        <div className="col-span-12 lg:col-span-3">
          <Card className="!p-2">
            {lists.map((l) => (
              <button
                key={l.id}
                onClick={() => setSelected(l.id)}
                className={clsx('flex w-full items-center gap-2 rounded-xl px-3 py-2 text-left', selected === l.id ? 'bg-surface-2' : 'hover:bg-surface-2/60')}
              >
                <span className="h-3 w-3 rounded-full" style={{ background: l.color }} />
                <span className="text-sm font-medium text-text">{l.name}</span>
              </button>
            ))}
            {!lists.length && <p className="px-3 py-4 text-sm text-muted">No watchlists.</p>}
          </Card>
        </div>

        <div className="col-span-12 lg:col-span-9">
          <Card>
            {active ? (
              <>
                <div className="mb-3 flex items-center justify-between gap-2">
                  <div className="flex items-center gap-2">
                    <span className="h-3 w-3 rounded-full" style={{ background: active.color }} />
                    <h2 className="text-sm font-semibold text-text">{active.name}</h2>
                    <span className="chip">{items.length} coins</span>
                  </div>
                  {lists.length > 1 && (
                    <button
                      className="btn-ghost text-down"
                      onClick={async () => {
                        await api.watchlist.remove(active.id)
                        await loadLists(lists.find((l) => l.id !== active.id)?.id)
                      }}
                    >
                      <Trash2 size={15} /> Delete
                    </button>
                  )}
                </div>

                <div className="mb-3 max-w-md">
                  <CoinPicker onSelect={(c) => addCoin(c.id, c.symbol)} placeholder="Add a coin to this list…" />
                </div>

                {items.length ? (
                  <div className="overflow-x-auto">
                    <table className="w-full min-w-[640px] text-sm">
                      <thead>
                        <tr className="border-b border-border text-left text-xs uppercase tracking-wide text-muted">
                          <th className="py-2 pr-2 font-medium">Asset</th>
                          <th className="py-2 pr-2 text-right font-medium">Price</th>
                          <th className="py-2 pr-2 text-right font-medium">24h</th>
                          <th className="py-2 pr-2 text-right font-medium">7d</th>
                          <th className="py-2 pr-2 text-right font-medium">Mkt Cap</th>
                          {settings.showSparklines && <th className="py-2 pr-2 text-right font-medium">Trend</th>}
                          <th className="py-2 pr-2"></th>
                        </tr>
                      </thead>
                      <tbody>
                        {items.map((it) => {
                          const c = priceMap.get(it.coinId)
                          return (
                            <tr
                              key={it.id}
                              className="cursor-pointer border-b border-border/60 hover:bg-surface-2"
                              onClick={() => navigate(`/market/${it.coinId}`)}
                            >
                              <td className="py-2.5 pr-2">
                                <div className="flex items-center gap-2">
                                  <CoinAvatar src={c?.image} symbol={it.symbol} size={22} />
                                  <span className="font-medium text-text">{c?.name ?? it.symbol}</span>
                                  <span className="text-xs text-muted">{it.symbol}</span>
                                </div>
                              </td>
                              <td className="py-2.5 pr-2 text-right tabular-nums text-text">{formatCurrency(c?.currentPrice ?? null, vs)}</td>
                              <td className="py-2.5 pr-2 text-right"><Change value={c?.priceChangePercentage24h} /></td>
                              <td className="py-2.5 pr-2 text-right"><Change value={c?.priceChangePercentage7d} /></td>
                              <td className="py-2.5 pr-2 text-right tabular-nums text-muted">{formatCompact(c?.marketCap)}</td>
                              {settings.showSparklines && (
                                <td className="py-2.5 pr-2">
                                  <div className="flex justify-end">
                                    <Sparkline data={c?.sparkline7d} />
                                  </div>
                                </td>
                              )}
                              <td className="py-2.5 pr-2 text-right" onClick={(e) => e.stopPropagation()}>
                                <button
                                  className="btn-ghost h-7 w-7 !p-0 text-muted"
                                  onClick={async () => {
                                    await api.watchlist.removeItem(it.id)
                                    void loadItems()
                                  }}
                                >
                                  <X size={15} />
                                </button>
                              </td>
                            </tr>
                          )
                        })}
                      </tbody>
                    </table>
                  </div>
                ) : (
                  <EmptyState title="This list is empty" message="Search above to add coins." />
                )}
              </>
            ) : (
              <EmptyState title="No watchlist selected" message="Create one to get started." />
            )}
          </Card>
        </div>
      </div>

      <CreateWatchlistModal
        open={createOpen}
        onClose={() => setCreateOpen(false)}
        onCreated={async (w) => {
          setCreateOpen(false)
          await loadLists(w.id)
        }}
      />
    </div>
  )
}

function CreateWatchlistModal({
  open,
  onClose,
  onCreated
}: {
  open: boolean
  onClose: () => void
  onCreated: (w: Watchlist) => void
}): JSX.Element {
  const [name, setName] = useState('')
  const [color, setColor] = useState(COLORS[0])
  return (
    <Modal open={open} onClose={onClose} title="New watchlist" width="max-w-sm">
      <input value={name} onChange={(e) => setName(e.target.value)} placeholder="List name" className="input" autoFocus />
      <div className="mt-3 flex gap-2">
        {COLORS.map((c) => (
          <button
            key={c}
            onClick={() => setColor(c)}
            className={clsx('h-7 w-7 rounded-full', color === c && 'ring-2 ring-offset-2 ring-offset-surface')}
            style={{ background: c, boxShadow: color === c ? `0 0 0 2px ${c}` : undefined }}
          />
        ))}
      </div>
      <button
        className="btn-primary mt-4 w-full"
        disabled={!name.trim()}
        onClick={async () => {
          const w = await api.watchlist.create(name.trim(), color)
          setName('')
          onCreated(w)
        }}
      >
        Create list
      </button>
    </Modal>
  )
}
