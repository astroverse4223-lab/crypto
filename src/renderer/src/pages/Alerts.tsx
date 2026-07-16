import { useEffect, useState } from 'react'
import { Plus, Trash2, Bell, BellOff } from 'lucide-react'
import { clsx } from 'clsx'
import { api } from '../lib/api'
import { useSettings } from '../store/settings'
import { PageHeader } from '../components/PageHeader'
import { CoinPicker, type PickedCoin } from '../components/CoinPicker'
import { Card, EmptyState, Modal, Toggle } from '../components/ui'
import { formatNumber, timeAgo } from '../lib/format'
import type { Alert, AlertKind } from '@shared/types'

const KINDS: { value: AlertKind; label: string; needsCoin: boolean; unit: string }[] = [
  { value: 'price_above', label: 'Price rises above', needsCoin: true, unit: 'price' },
  { value: 'price_below', label: 'Price falls below', needsCoin: true, unit: 'price' },
  { value: 'percent_change', label: '24h change exceeds', needsCoin: true, unit: '%' },
  { value: 'volume_spike', label: '24h volume above', needsCoin: true, unit: 'volume' },
  { value: 'portfolio_value', label: 'Total portfolio value reaches', needsCoin: false, unit: 'value' }
]

export default function Alerts(): JSX.Element {
  const { settings } = useSettings()
  const [alerts, setAlerts] = useState<Alert[]>([])
  const [open, setOpen] = useState(false)

  const load = async (): Promise<void> => setAlerts(await api.alerts.list())
  useEffect(() => {
    void load()
  }, [])

  const describe = (a: Alert): string => {
    const k = KINDS.find((x) => x.value === a.kind)
    const target = a.kind === 'percent_change' ? `${a.threshold}%` : formatNumber(a.threshold, 2)
    return `${a.symbol ? a.symbol + ' — ' : ''}${k?.label ?? a.kind} ${target}`
  }

  return (
    <div>
      <PageHeader
        title="Alerts"
        subtitle="Get desktop notifications when the market moves"
        actions={
          <button className="btn-primary" onClick={() => setOpen(true)}>
            <Plus size={16} /> New alert
          </button>
        }
      />

      {alerts.length ? (
        <div className="grid grid-cols-1 gap-3 md:grid-cols-2">
          {alerts.map((a) => (
            <Card key={a.id} className="flex items-center gap-3">
              <div className={clsx('flex h-10 w-10 items-center justify-center rounded-xl', a.enabled ? 'bg-accent/15 text-accent' : 'bg-surface-3 text-muted')}>
                {a.enabled ? <Bell size={18} /> : <BellOff size={18} />}
              </div>
              <div className="min-w-0 flex-1">
                <div className="truncate text-sm font-medium text-text">{describe(a)}</div>
                <div className="text-xs text-muted">
                  {a.repeat ? 'Repeating' : 'One-time'}
                  {a.lastTriggered ? ` · last fired ${timeAgo(a.lastTriggered)}` : ''}
                  {!a.enabled && ' · triggered'}
                </div>
              </div>
              <Toggle
                checked={a.enabled}
                onChange={async (enabled) => {
                  await api.alerts.update(a.id, { enabled })
                  void load()
                }}
              />
              <button
                className="btn-ghost h-8 w-8 !p-0 text-down"
                onClick={async () => {
                  await api.alerts.remove(a.id)
                  void load()
                }}
              >
                <Trash2 size={15} />
              </button>
            </Card>
          ))}
        </div>
      ) : (
        <EmptyState
          title="No alerts yet"
          message="Create price, percentage, volume or portfolio-value alerts. Notifications appear on your desktop."
          icon={<Bell size={28} />}
          action={
            <button className="btn-primary" onClick={() => setOpen(true)}>
              <Plus size={16} /> Create your first alert
            </button>
          }
        />
      )}

      <CreateAlertModal
        open={open}
        currency={settings.baseCurrency}
        onClose={() => setOpen(false)}
        onCreated={() => {
          setOpen(false)
          void load()
        }}
      />
    </div>
  )
}

function CreateAlertModal({
  open,
  currency,
  onClose,
  onCreated
}: {
  open: boolean
  currency: string
  onClose: () => void
  onCreated: () => void
}): JSX.Element {
  const [kind, setKind] = useState<AlertKind>('price_above')
  const [coin, setCoin] = useState<PickedCoin | null>(null)
  const [threshold, setThreshold] = useState('')
  const [repeat, setRepeat] = useState(false)

  const meta = KINDS.find((k) => k.value === kind)!

  const create = async (): Promise<void> => {
    if (meta.needsCoin && !coin) return
    if (!Number(threshold)) return
    await api.alerts.create({
      coinId: meta.needsCoin ? coin!.id : null,
      symbol: meta.needsCoin ? coin!.symbol : null,
      kind,
      threshold: Number(threshold),
      vsCurrency: currency,
      enabled: true,
      repeat,
      note: null
    })
    setCoin(null)
    setThreshold('')
    onCreated()
  }

  return (
    <Modal open={open} onClose={onClose} title="New alert">
      <div className="space-y-3">
        <div>
          <label className="mb-1 block text-xs text-muted">Condition</label>
          <select value={kind} onChange={(e) => setKind(e.target.value as AlertKind)} className="input">
            {KINDS.map((k) => (
              <option key={k.value} value={k.value}>
                {k.label}
              </option>
            ))}
          </select>
        </div>
        {meta.needsCoin && (
          <div>
            <label className="mb-1 block text-xs text-muted">Coin</label>
            <CoinPicker value={coin} onSelect={setCoin} />
          </div>
        )}
        <div>
          <label className="mb-1 block text-xs text-muted">
            Threshold {meta.unit === '%' ? '(%)' : meta.unit === 'price' || meta.unit === 'value' ? `(${currency.toUpperCase()})` : ''}
          </label>
          <input value={threshold} onChange={(e) => setThreshold(e.target.value)} placeholder="0.00" className="input tabular-nums" />
        </div>
        <label className="flex items-center justify-between rounded-xl border border-border bg-surface-2 px-3 py-2">
          <span className="text-sm text-text">Repeat (re-arm after firing)</span>
          <Toggle checked={repeat} onChange={setRepeat} />
        </label>
        <button className="btn-primary w-full" onClick={create} disabled={(meta.needsCoin && !coin) || !Number(threshold)}>
          Create alert
        </button>
      </div>
    </Modal>
  )
}
