import { useEffect, useState } from 'react'
import {
  Palette,
  Database,
  Bot,
  ShieldCheck,
  DownloadCloud,
  Info,
  Check,
  Save,
  Upload
} from 'lucide-react'
import { clsx } from 'clsx'
import { api } from '../lib/api'
import { useSettings } from '../store/settings'
import { useUi } from '../store/ui'
import { PageHeader } from '../components/PageHeader'
import { Card, Segmented, Toggle } from '../components/ui'
import { ACCENTS, FIAT_CURRENCIES } from '@shared/constants'

function Row({ label, hint, children }: { label: string; hint?: string; children: React.ReactNode }): JSX.Element {
  return (
    <div className="flex items-center justify-between gap-4 py-2.5">
      <div>
        <div className="text-sm font-medium text-text">{label}</div>
        {hint && <div className="text-xs text-muted">{hint}</div>}
      </div>
      <div className="shrink-0">{children}</div>
    </div>
  )
}

function Section({ icon, title, children }: { icon: React.ReactNode; title: string; children: React.ReactNode }): JSX.Element {
  return (
    <Card className="mb-4">
      <div className="mb-2 flex items-center gap-2 text-sm font-semibold text-text">
        {icon} {title}
      </div>
      <div className="divide-y divide-border">{children}</div>
    </Card>
  )
}

export default function Settings(): JSX.Element {
  const { settings, update } = useSettings()
  const { pushToast, setHasPassword, hasPassword } = useUi()
  const [version, setVersion] = useState('')
  const [apiKey, setApiKey] = useState(settings.coingeckoApiKey)
  const [aiHost, setAiHost] = useState(settings.aiHost)

  useEffect(() => {
    void api.app.getVersion().then(setVersion)
  }, [])
  useEffect(() => {
    setApiKey(settings.coingeckoApiKey)
    setAiHost(settings.aiHost)
  }, [settings.coingeckoApiKey, settings.aiHost])

  return (
    <div className="mx-auto max-w-3xl">
      <PageHeader title="Settings" subtitle="Personalize Nexus Crypto" />

      <Section icon={<Palette size={16} />} title="Appearance">
        <Row label="Theme">
          <Segmented
            options={[
              { value: 'dark', label: 'Dark' },
              { value: 'light', label: 'Light' },
              { value: 'system', label: 'System' }
            ]}
            value={settings.theme}
            onChange={(theme) => update({ theme })}
          />
        </Row>
        <Row label="Accent color">
          <div className="flex flex-wrap gap-2">
            {Object.entries(ACCENTS).map(([key, a]) => (
              <button
                key={key}
                onClick={() => update({ accent: key })}
                className={clsx('flex h-7 w-7 items-center justify-center rounded-full', settings.accent === key && 'ring-2 ring-offset-2 ring-offset-surface')}
                style={{ background: `rgb(${a.accent})` }}
                title={a.label}
              >
                {settings.accent === key && <Check size={14} className="text-white" />}
              </button>
            ))}
          </div>
        </Row>
        <Row label="Font size" hint={`${Math.round(settings.fontScale * 100)}%`}>
          <input
            type="range"
            min={0.85}
            max={1.3}
            step={0.05}
            value={settings.fontScale}
            onChange={(e) => update({ fontScale: Number(e.target.value) })}
            className="w-40 accent-[rgb(var(--c-accent))]"
          />
        </Row>
        <Row label="Show sparklines" hint="Mini 7-day trend charts in tables">
          <Toggle checked={settings.showSparklines} onChange={(v) => update({ showSparklines: v })} />
        </Row>
      </Section>

      <Section icon={<Database size={16} />} title="Data">
        <Row label="Base currency" hint="Used for all valuations">
          <select value={settings.baseCurrency} onChange={(e) => update({ baseCurrency: e.target.value })} className="input w-28 cursor-pointer">
            {FIAT_CURRENCIES.map((c) => (
              <option key={c} value={c}>
                {c.toUpperCase()}
              </option>
            ))}
          </select>
        </Row>
        <Row label="Refresh interval" hint="How often live data updates">
          <select value={settings.refreshIntervalSec} onChange={(e) => update({ refreshIntervalSec: Number(e.target.value) })} className="input w-28 cursor-pointer">
            {[30, 60, 120, 300].map((s) => (
              <option key={s} value={s}>
                {s < 60 ? `${s}s` : `${s / 60}m`}
              </option>
            ))}
          </select>
        </Row>
        <Row label="CoinGecko API key" hint="Optional — for a higher rate limit (Demo key)">
          <div className="flex items-center gap-2">
            <input
              value={apiKey}
              onChange={(e) => setApiKey(e.target.value)}
              placeholder="CG-…"
              className="input w-52 font-mono text-xs"
              type="password"
            />
            <button
              className="btn-outline"
              onClick={() => {
                void update({ coingeckoApiKey: apiKey.trim() })
                pushToast({ kind: 'success', title: 'Saved', message: 'API key updated' })
              }}
            >
              <Save size={15} />
            </button>
          </div>
        </Row>
      </Section>

      <Section icon={<Bot size={16} />} title="AI Assistant">
        <Row label="Ollama host" hint="Local endpoint for the AI assistant">
          <div className="flex items-center gap-2">
            <input value={aiHost} onChange={(e) => setAiHost(e.target.value)} className="input w-56 font-mono text-xs" />
            <button
              className="btn-outline"
              onClick={() => {
                void update({ aiHost: aiHost.trim() })
                pushToast({ kind: 'success', title: 'Saved', message: 'Ollama host updated' })
              }}
            >
              <Save size={15} />
            </button>
          </div>
        </Row>
        <Row label="Active model" hint="Choose in the AI Assistant tab">
          <span className="chip">{settings.aiModel || 'none selected'}</span>
        </Row>
      </Section>

      <SecuritySection hasPassword={hasPassword} setHasPassword={setHasPassword} />

      <Section icon={<DownloadCloud size={16} />} title="Backup & Updates">
        <Row label="Export data" hint="Save portfolios, watchlists, alerts & settings">
          <button
            className="btn-outline"
            onClick={async () => {
              const res = await api.app.exportBackup()
              pushToast(res.ok ? { kind: 'success', title: 'Backup saved', message: res.data } : { kind: 'error', title: 'Export failed', message: res.error })
            }}
          >
            <DownloadCloud size={15} /> Export
          </button>
        </Row>
        <Row label="Import data" hint="Restore from a backup file (replaces current data)">
          <button
            className="btn-outline"
            onClick={async () => {
              const res = await api.app.importBackup()
              if (res.ok) {
                pushToast({ kind: 'success', title: 'Import complete', message: 'Reloading…' })
                setTimeout(() => window.location.reload(), 1200)
              } else {
                pushToast({ kind: 'error', title: 'Import failed', message: res.error })
              }
            }}
          >
            <Upload size={15} /> Import
          </button>
        </Row>
        <Row label="Check for updates" hint={`Current version ${version}`}>
          <button
            className="btn-outline"
            onClick={async () => {
              await api.app.checkForUpdates()
              pushToast({ kind: 'info', title: 'Checking for updates…' })
            }}
          >
            Check now
          </button>
        </Row>
      </Section>

      <Section icon={<Info size={16} />} title="About">
        <Row label="Nexus Crypto" hint={`Version ${version}`}>
          <span className="chip">Educational · not financial advice</span>
        </Row>
        <div className="pt-2 text-xs leading-relaxed text-muted">
          Market data by CoinGecko. Fear &amp; Greed by alternative.me. News aggregated from public RSS feeds. AI is
          provided locally by Ollama. Nothing in this app constitutes financial advice — always do your own research.
        </div>
      </Section>
    </div>
  )
}

function SecuritySection({
  hasPassword,
  setHasPassword
}: {
  hasPassword: boolean
  setHasPassword: (v: boolean) => void
}): JSX.Element {
  const { settings, update } = useSettings()
  const { pushToast } = useUi()
  const [current, setCurrent] = useState('')
  const [next, setNext] = useState('')

  const save = async (): Promise<void> => {
    if (hasPassword) {
      const res = await api.security.changePassword(current, next)
      if (!res.ok) return pushToast({ kind: 'error', title: 'Failed', message: res.error })
      pushToast({ kind: 'success', title: 'Password updated' })
    } else {
      const res = await api.security.setPassword(next)
      if (!res.ok) return pushToast({ kind: 'error', title: 'Failed', message: res.error })
      setHasPassword(true)
      pushToast({ kind: 'success', title: 'Password set', message: 'The app will now lock' })
    }
    setCurrent('')
    setNext('')
  }

  const remove = async (): Promise<void> => {
    const res = await api.security.removePassword(current)
    if (!res.ok) return pushToast({ kind: 'error', title: 'Failed', message: res.error })
    setHasPassword(false)
    setCurrent('')
    pushToast({ kind: 'success', title: 'Password removed' })
  }

  return (
    <Section icon={<ShieldCheck size={16} />} title="Security">
      <Row label="App password" hint={hasPassword ? 'A password is set' : 'No password set'}>
        <span className={clsx('chip', hasPassword ? 'text-up' : 'text-muted')}>{hasPassword ? 'Enabled' : 'Disabled'}</span>
      </Row>
      <div className="space-y-2 py-2">
        {hasPassword && (
          <input type="password" value={current} onChange={(e) => setCurrent(e.target.value)} placeholder="Current password" className="input" />
        )}
        <input type="password" value={next} onChange={(e) => setNext(e.target.value)} placeholder={hasPassword ? 'New password' : 'Set a password'} className="input" />
        <div className="flex gap-2">
          <button className="btn-primary flex-1" onClick={save} disabled={!next || (hasPassword && !current)}>
            {hasPassword ? 'Change password' : 'Set password'}
          </button>
          {hasPassword && (
            <button className="btn-outline text-down" onClick={remove} disabled={!current}>
              Remove
            </button>
          )}
        </div>
      </div>
      <Row label="Auto-lock" hint="Lock automatically after inactivity">
        <select
          value={settings.autoLockMinutes}
          onChange={(e) => update({ autoLockMinutes: Number(e.target.value) })}
          className="input w-32 cursor-pointer"
          disabled={!hasPassword}
        >
          <option value={0}>Never</option>
          <option value={1}>1 min</option>
          <option value={5}>5 min</option>
          <option value={15}>15 min</option>
          <option value={30}>30 min</option>
        </select>
      </Row>
    </Section>
  )
}
