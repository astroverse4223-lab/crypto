import { useEffect, useState } from 'react'
import { Star } from 'lucide-react'
import { clsx } from 'clsx'
import { api } from '../lib/api'
import { useUi } from '../store/ui'
import { Modal } from './ui'
import type { Watchlist } from '@shared/types'

export function AddToWatchlist({
  coinId,
  symbol,
  compact
}: {
  coinId: string
  symbol: string
  compact?: boolean
}): JSX.Element {
  const [open, setOpen] = useState(false)
  const [lists, setLists] = useState<Watchlist[]>([])
  const { pushToast } = useUi()

  useEffect(() => {
    if (open) void api.watchlist.list().then(setLists)
  }, [open])

  const add = async (id: number, name: string): Promise<void> => {
    await api.watchlist.addItem(id, coinId, symbol)
    setOpen(false)
    pushToast({ kind: 'success', title: 'Added to watchlist', message: `${symbol} → ${name}` })
  }

  return (
    <>
      <button
        onClick={(e) => {
          e.stopPropagation()
          setOpen(true)
        }}
        className={clsx('btn-ghost', compact ? 'h-8 w-8 !p-0' : '')}
        title="Add to watchlist"
      >
        <Star size={16} />
        {!compact && <span>Watch</span>}
      </button>
      <Modal open={open} onClose={() => setOpen(false)} title={`Add ${symbol} to watchlist`} width="max-w-sm">
        <div className="space-y-1">
          {lists.map((w) => (
            <button
              key={w.id}
              onClick={() => add(w.id, w.name)}
              className="flex w-full items-center gap-3 rounded-xl px-3 py-2 text-left hover:bg-surface-2"
            >
              <span className="h-3 w-3 rounded-full" style={{ background: w.color }} />
              <span className="text-sm text-text">{w.name}</span>
            </button>
          ))}
          {!lists.length && <p className="py-4 text-center text-sm text-muted">No watchlists yet.</p>}
        </div>
      </Modal>
    </>
  )
}
