import { useEffect, useState } from 'react'
import { Search, Lock, RefreshCw } from 'lucide-react'
import { useSettings } from '../store/settings'
import { useUi } from '../store/ui'
import { api } from '../lib/api'
import { FIAT_CURRENCIES } from '@shared/constants'
import { GlobalSearch } from './GlobalSearch'

export function Topbar(): JSX.Element {
  const { settings, update } = useSettings()
  const { hasPassword } = useUi()
  const [searchOpen, setSearchOpen] = useState(false)

  useEffect(() => {
    const onKey = (e: KeyboardEvent): void => {
      if ((e.ctrlKey || e.metaKey) && e.key.toLowerCase() === 'k') {
        e.preventDefault()
        setSearchOpen(true)
      }
    }
    window.addEventListener('keydown', onKey)
    return () => window.removeEventListener('keydown', onKey)
  }, [])

  return (
    <header className="drag-region flex h-14 items-center gap-3 border-b border-border bg-surface px-4">
      <button
        onClick={() => setSearchOpen(true)}
        className="no-drag flex w-72 items-center gap-2 rounded-xl border border-border bg-surface-2 px-3 py-2 text-sm text-muted transition-colors hover:border-accent"
      >
        <Search size={15} />
        <span>Search coins…</span>
        <kbd className="ml-auto rounded bg-surface-3 px-1.5 py-0.5 text-[10px] text-muted">Ctrl K</kbd>
      </button>

      <div className="ml-auto flex items-center gap-2 no-drag">
        <select
          value={settings.baseCurrency}
          onChange={(e) => update({ baseCurrency: e.target.value })}
          className="input w-24 cursor-pointer py-1.5"
          title="Display currency"
        >
          {FIAT_CURRENCIES.map((c) => (
            <option key={c} value={c}>
              {c.toUpperCase()}
            </option>
          ))}
        </select>

        <button
          className="btn-ghost h-9 w-9 !p-0"
          title="Reload data"
          onClick={() => window.location.reload()}
        >
          <RefreshCw size={17} />
        </button>

        {hasPassword && (
          <button className="btn-ghost h-9 w-9 !p-0" title="Lock app" onClick={() => api.security.lock()}>
            <Lock size={17} />
          </button>
        )}
      </div>

      <GlobalSearch open={searchOpen} onClose={() => setSearchOpen(false)} />
    </header>
  )
}
