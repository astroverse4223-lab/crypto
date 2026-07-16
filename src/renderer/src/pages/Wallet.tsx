import { useEffect, useState } from 'react'
import { Plus, Trash2, Eye, RefreshCw, ExternalLink, ShieldCheck } from 'lucide-react'
import { clsx } from 'clsx'
import { api } from '../lib/api'
import { useSettings } from '../store/settings'
import { useUi } from '../store/ui'
import { PageHeader } from '../components/PageHeader'
import { Card, EmptyState, Modal, StatTile } from '../components/ui'
import { formatCurrency, formatNumber } from '../lib/format'
import type { WalletBalance, WalletChain, WatchedWallet } from '@shared/types'

const CHAINS: { value: WalletChain; label: string; explorer: (a: string) => string }[] = [
  { value: 'ethereum', label: 'Ethereum', explorer: (a) => `https://etherscan.io/address/${a}` },
  { value: 'bitcoin', label: 'Bitcoin', explorer: (a) => `https://blockstream.info/address/${a}` },
  { value: 'solana', label: 'Solana', explorer: (a) => `https://solscan.io/account/${a}` }
]

export default function Wallet(): JSX.Element {
  const { settings } = useSettings()
  const { pushToast } = useUi()
  const vs = settings.baseCurrency
  const [wallets, setWallets] = useState<WatchedWallet[]>([])
  const [balances, setBalances] = useState<Record<number, WalletBalance>>({})
  const [loading, setLoading] = useState(false)
  const [open, setOpen] = useState(false)

  const load = async (): Promise<void> => setWallets(await api.wallet.list())
  useEffect(() => {
    void load()
  }, [])

  const refreshBalances = async (list = wallets): Promise<void> => {
    if (!list.length) return
    setLoading(true)
    const entries = await Promise.all(
      list.map(async (w) => [w.id, await api.wallet.getBalance(w.address, w.chain, vs)] as const)
    )
    setBalances(Object.fromEntries(entries))
    setLoading(false)
  }
  useEffect(() => {
    void refreshBalances()
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [wallets, vs])

  const total = Object.values(balances).reduce((s, b) => s + (b.fiatValue ?? 0), 0)

  return (
    <div>
      <PageHeader
        title="Wallets"
        subtitle="Watch-only balance tracking — no private keys are ever stored"
        actions={
          <>
            <button className="btn-outline" onClick={() => refreshBalances()}>
              <RefreshCw size={16} className={clsx(loading && 'animate-spin')} /> Refresh
            </button>
            <button className="btn-primary" onClick={() => setOpen(true)}>
              <Plus size={16} /> Add address
            </button>
          </>
        }
      />

      <div className="mb-4 flex items-start gap-2 rounded-xl border border-accent/30 bg-accent/10 px-4 py-2.5 text-xs text-muted">
        <ShieldCheck size={16} className="mt-0.5 shrink-0 text-accent" />
        <span>
          These wallets are <strong className="text-text">read-only</strong>. Nexus reads public balances from public
          blockchain nodes. It never asks for, stores, or transmits private keys or seed phrases. To send funds, use your own wallet app.
        </span>
      </div>

      {wallets.length > 0 && (
        <div className="mb-4 grid grid-cols-2 gap-3 md:grid-cols-3">
          <StatTile label="Total Tracked Value" value={formatCurrency(total, vs)} hint={`${wallets.length} address${wallets.length > 1 ? 'es' : ''}`} />
        </div>
      )}

      {wallets.length ? (
        <div className="grid grid-cols-1 gap-3 md:grid-cols-2">
          {wallets.map((w) => {
            const b = balances[w.id]
            const chain = CHAINS.find((c) => c.value === w.chain)!
            return (
              <Card key={w.id}>
                <div className="flex items-start justify-between">
                  <div className="flex items-center gap-2">
                    <div className="flex h-9 w-9 items-center justify-center rounded-xl bg-surface-3 text-muted">
                      <Eye size={17} />
                    </div>
                    <div>
                      <div className="text-sm font-semibold text-text">{w.label}</div>
                      <div className="chip mt-0.5 capitalize">{chain.label}</div>
                    </div>
                  </div>
                  <button
                    className="btn-ghost h-8 w-8 !p-0 text-down"
                    onClick={async () => {
                      await api.wallet.remove(w.id)
                      void load()
                    }}
                  >
                    <Trash2 size={15} />
                  </button>
                </div>

                <div className="mt-3">
                  {b?.error ? (
                    <div className="text-sm text-down">Could not fetch balance: {b.error}</div>
                  ) : b ? (
                    <div className="flex items-end justify-between">
                      <div>
                        <div className="text-lg font-semibold tabular-nums text-text">
                          {formatNumber(b.nativeBalance, 6)} {b.nativeSymbol}
                        </div>
                        <div className="text-sm text-muted">{b.fiatValue != null ? formatCurrency(b.fiatValue, vs) : '—'}</div>
                      </div>
                    </div>
                  ) : (
                    <div className="text-sm text-muted">Loading balance…</div>
                  )}
                </div>

                <div className="mt-3 flex items-center justify-between">
                  <code className="truncate rounded bg-surface-2 px-2 py-1 font-mono text-[11px] text-muted" title={w.address}>
                    {w.address.slice(0, 10)}…{w.address.slice(-8)}
                  </code>
                  <button className="btn-ghost !px-2 text-xs" onClick={() => api.app.openExternal(chain.explorer(w.address))}>
                    Explorer <ExternalLink size={12} />
                  </button>
                </div>
              </Card>
            )
          })}
        </div>
      ) : (
        <EmptyState
          title="No wallets tracked"
          message="Add a public address to monitor its balance. Supports Ethereum, Bitcoin and Solana."
          icon={<Eye size={28} />}
          action={
            <button className="btn-primary" onClick={() => setOpen(true)}>
              <Plus size={16} /> Add address
            </button>
          }
        />
      )}

      <AddWalletModal
        open={open}
        onClose={() => setOpen(false)}
        onAdded={async () => {
          setOpen(false)
          await load()
          pushToast({ kind: 'success', title: 'Wallet added', message: 'Fetching balance…' })
        }}
      />
    </div>
  )
}

function AddWalletModal({ open, onClose, onAdded }: { open: boolean; onClose: () => void; onAdded: () => void }): JSX.Element {
  const [label, setLabel] = useState('')
  const [address, setAddress] = useState('')
  const [chain, setChain] = useState<WalletChain>('ethereum')
  const [error, setError] = useState('')

  const submit = async (): Promise<void> => {
    setError('')
    const res = await api.wallet.add(label || 'Wallet', address.trim(), chain)
    if (res.ok) {
      setLabel('')
      setAddress('')
      onAdded()
    } else {
      setError(res.error ?? 'Failed to add wallet')
    }
  }

  return (
    <Modal open={open} onClose={onClose} title="Add watch-only address">
      <div className="space-y-3">
        <div>
          <label className="mb-1 block text-xs text-muted">Label</label>
          <input value={label} onChange={(e) => setLabel(e.target.value)} placeholder="My cold wallet" className="input" />
        </div>
        <div>
          <label className="mb-1 block text-xs text-muted">Network</label>
          <select value={chain} onChange={(e) => setChain(e.target.value as WalletChain)} className="input">
            {CHAINS.map((c) => (
              <option key={c.value} value={c.value}>
                {c.label}
              </option>
            ))}
          </select>
        </div>
        <div>
          <label className="mb-1 block text-xs text-muted">Public address</label>
          <input value={address} onChange={(e) => setAddress(e.target.value)} placeholder="0x… / bc1… / …" className="input font-mono text-xs" />
        </div>
        {error && <p className="text-xs text-down">{error}</p>}
        <button className="btn-primary w-full" onClick={submit} disabled={!address.trim()}>
          Add wallet
        </button>
      </div>
    </Modal>
  )
}
