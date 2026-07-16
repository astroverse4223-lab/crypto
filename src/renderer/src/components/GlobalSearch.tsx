import { useEffect, useState } from 'react'
import { useNavigate } from 'react-router-dom'
import { Search } from 'lucide-react'
import { api } from '../lib/api'
import { useDebounced } from '../lib/hooks'
import { CoinAvatar, Modal, Spinner } from './ui'
import type { SearchResult } from '@shared/types'

export function GlobalSearch({ open, onClose }: { open: boolean; onClose: () => void }): JSX.Element {
  const [query, setQuery] = useState('')
  const debounced = useDebounced(query, 250)
  const [results, setResults] = useState<SearchResult['coins']>([])
  const [loading, setLoading] = useState(false)
  const navigate = useNavigate()

  useEffect(() => {
    if (!open) return
    if (!debounced.trim()) {
      setResults([])
      return
    }
    let active = true
    setLoading(true)
    api.market
      .search(debounced)
      .then((r) => active && setResults(r.coins))
      .catch(() => active && setResults([]))
      .finally(() => active && setLoading(false))
    return () => {
      active = false
    }
  }, [debounced, open])

  useEffect(() => {
    if (open) setQuery('')
  }, [open])

  const go = (id: string): void => {
    onClose()
    navigate(`/market/${id}`)
  }

  return (
    <Modal open={open} onClose={onClose} title="Search coins" width="max-w-xl">
      <div className="flex items-center gap-2 rounded-xl border border-border bg-surface-2 px-3">
        <Search size={16} className="text-muted" />
        <input
          autoFocus
          value={query}
          onChange={(e) => setQuery(e.target.value)}
          placeholder="Search by name or symbol…"
          className="w-full bg-transparent py-2.5 text-sm text-text outline-none placeholder:text-muted"
        />
        {loading && <Spinner />}
      </div>
      <div className="mt-3 max-h-80 space-y-1 overflow-y-auto">
        {results.map((c) => (
          <button
            key={c.id}
            onClick={() => go(c.id)}
            className="flex w-full items-center gap-3 rounded-xl px-3 py-2 text-left hover:bg-surface-2"
          >
            <CoinAvatar src={c.thumb} symbol={c.symbol} />
            <span className="text-sm font-medium text-text">{c.name}</span>
            <span className="text-xs text-muted">{c.symbol}</span>
            {c.marketCapRank && <span className="ml-auto chip">#{c.marketCapRank}</span>}
          </button>
        ))}
        {!loading && debounced && !results.length && (
          <div className="py-8 text-center text-sm text-muted">No results for “{debounced}”</div>
        )}
      </div>
    </Modal>
  )
}
