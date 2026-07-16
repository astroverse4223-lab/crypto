import { useEffect, useRef, useState } from 'react'
import { Search } from 'lucide-react'
import { api } from '../lib/api'
import { useDebounced } from '../lib/hooks'
import { CoinAvatar } from './ui'
import type { SearchResult } from '@shared/types'

export interface PickedCoin {
  id: string
  symbol: string
}

/** Inline typeahead for choosing a coin by name/symbol. */
export function CoinPicker({
  value,
  onSelect,
  placeholder = 'Search coin…'
}: {
  value?: PickedCoin | null
  onSelect: (coin: PickedCoin) => void
  placeholder?: string
}): JSX.Element {
  const [query, setQuery] = useState('')
  const [focused, setFocused] = useState(false)
  const [results, setResults] = useState<SearchResult['coins']>([])
  const debounced = useDebounced(query, 250)
  const ref = useRef<HTMLDivElement>(null)

  useEffect(() => {
    if (!debounced.trim()) return setResults([])
    let active = true
    api.market.search(debounced).then((r) => active && setResults(r.coins.slice(0, 8)))
    return () => {
      active = false
    }
  }, [debounced])

  useEffect(() => {
    const onClick = (e: MouseEvent): void => {
      if (ref.current && !ref.current.contains(e.target as Node)) setFocused(false)
    }
    document.addEventListener('mousedown', onClick)
    return () => document.removeEventListener('mousedown', onClick)
  }, [])

  return (
    <div ref={ref} className="relative">
      <div className="flex items-center gap-2 rounded-xl border border-border bg-surface-2 px-3">
        <Search size={15} className="text-muted" />
        <input
          value={query}
          onChange={(e) => setQuery(e.target.value)}
          onFocus={() => setFocused(true)}
          placeholder={value ? `${value.symbol} — change` : placeholder}
          className="w-full bg-transparent py-2 text-sm text-text outline-none placeholder:text-muted"
        />
      </div>
      {focused && results.length > 0 && (
        <div className="absolute z-20 mt-1 max-h-56 w-full overflow-y-auto rounded-xl border border-border bg-surface shadow-card">
          {results.map((c) => (
            <button
              key={c.id}
              onClick={() => {
                onSelect({ id: c.id, symbol: c.symbol })
                setQuery('')
                setFocused(false)
              }}
              className="flex w-full items-center gap-2 px-3 py-2 text-left hover:bg-surface-2"
            >
              <CoinAvatar src={c.thumb} symbol={c.symbol} size={20} />
              <span className="text-sm text-text">{c.name}</span>
              <span className="ml-auto text-xs text-muted">{c.symbol}</span>
            </button>
          ))}
        </div>
      )}
    </div>
  )
}
