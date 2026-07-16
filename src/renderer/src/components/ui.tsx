import { clsx } from 'clsx'
import { ReactNode, useEffect } from 'react'
import { X } from 'lucide-react'
import { changeClass, formatPercent } from '../lib/format'

/** CVD-safe categorical order (Okabe–Ito) for pies / category legends. */
export const CATEGORICAL = [
  '#E69F00', '#56B4E9', '#009E73', '#F0E442',
  '#0072B2', '#D55E00', '#CC79A7', '#999999'
]

export function Card({ className, children }: { className?: string; children: ReactNode }): JSX.Element {
  return <div className={clsx('card p-4', className)}>{children}</div>
}

export function SectionHeader({
  title,
  subtitle,
  action
}: {
  title: string
  subtitle?: string
  action?: ReactNode
}): JSX.Element {
  return (
    <div className="mb-3 flex items-start justify-between gap-3">
      <div>
        <h2 className="text-sm font-semibold text-text">{title}</h2>
        {subtitle && <p className="text-xs text-muted">{subtitle}</p>}
      </div>
      {action}
    </div>
  )
}

export function StatTile({
  label,
  value,
  change,
  hint
}: {
  label: string
  value: ReactNode
  change?: number | null
  hint?: ReactNode
}): JSX.Element {
  return (
    <div className="card p-4">
      <div className="text-xs font-medium uppercase tracking-wide text-muted">{label}</div>
      <div className="mt-1.5 text-2xl font-semibold tabular-nums text-text">{value}</div>
      {change !== undefined && (
        <div className={clsx('mt-1 text-sm font-medium tabular-nums', changeClass(change))}>
          {formatPercent(change)}
        </div>
      )}
      {hint && <div className="mt-1 text-xs text-muted">{hint}</div>}
    </div>
  )
}

export function Change({ value, className }: { value: number | null | undefined; className?: string }): JSX.Element {
  return <span className={clsx('tabular-nums font-medium', changeClass(value), className)}>{formatPercent(value)}</span>
}

export function Spinner({ className }: { className?: string }): JSX.Element {
  return (
    <div
      className={clsx('inline-block h-4 w-4 animate-spin rounded-full border-2 border-muted border-t-accent', className)}
    />
  )
}

export function Skeleton({ className }: { className?: string }): JSX.Element {
  return <div className={clsx('skeleton rounded-lg', className)} />
}

export function EmptyState({
  title,
  message,
  icon,
  action
}: {
  title: string
  message?: string
  icon?: ReactNode
  action?: ReactNode
}): JSX.Element {
  return (
    <div className="flex flex-col items-center justify-center gap-2 rounded-2xl border border-dashed border-border px-6 py-12 text-center">
      {icon && <div className="text-muted">{icon}</div>}
      <div className="text-sm font-semibold text-text">{title}</div>
      {message && <div className="max-w-sm text-xs text-muted">{message}</div>}
      {action && <div className="mt-2">{action}</div>}
    </div>
  )
}

export function CoinAvatar({ src, symbol, size = 24 }: { src?: string; symbol?: string; size?: number }): JSX.Element {
  if (src) {
    return (
      <img
        src={src}
        alt={symbol ?? ''}
        width={size}
        height={size}
        className="rounded-full bg-surface-2"
        loading="lazy"
        onError={(e) => ((e.currentTarget.style.visibility = 'hidden'))}
      />
    )
  }
  return (
    <div
      style={{ width: size, height: size, fontSize: size * 0.4 }}
      className="flex items-center justify-center rounded-full bg-surface-3 font-semibold text-muted"
    >
      {symbol?.slice(0, 3)}
    </div>
  )
}

export function Toggle({ checked, onChange }: { checked: boolean; onChange: (v: boolean) => void }): JSX.Element {
  return (
    <button
      type="button"
      role="switch"
      aria-checked={checked}
      onClick={() => onChange(!checked)}
      className={clsx(
        'relative h-6 w-11 rounded-full transition-colors',
        checked ? 'bg-accent' : 'bg-surface-3'
      )}
    >
      <span
        className={clsx(
          'absolute top-0.5 h-5 w-5 rounded-full bg-white transition-transform',
          checked ? 'left-0.5 translate-x-5' : 'left-0.5'
        )}
      />
    </button>
  )
}

export function Segmented<T extends string>({
  options,
  value,
  onChange
}: {
  options: { value: T; label: string }[]
  value: T
  onChange: (v: T) => void
}): JSX.Element {
  return (
    <div className="inline-flex rounded-xl border border-border bg-surface-2 p-0.5">
      {options.map((o) => (
        <button
          key={o.value}
          onClick={() => onChange(o.value)}
          className={clsx(
            'rounded-lg px-3 py-1 text-xs font-medium transition-colors',
            value === o.value ? 'bg-accent text-accent-fg' : 'text-muted hover:text-text'
          )}
        >
          {o.label}
        </button>
      ))}
    </div>
  )
}

export function Modal({
  open,
  onClose,
  title,
  children,
  width = 'max-w-lg'
}: {
  open: boolean
  onClose: () => void
  title: string
  children: ReactNode
  width?: string
}): JSX.Element | null {
  useEffect(() => {
    if (!open) return
    const onKey = (e: KeyboardEvent): void => {
      if (e.key === 'Escape') onClose()
    }
    window.addEventListener('keydown', onKey)
    return () => window.removeEventListener('keydown', onKey)
  }, [open, onClose])

  if (!open) return null
  return (
    <div className="fixed inset-0 z-50 flex items-center justify-center p-4">
      <div className="absolute inset-0 bg-black/50 backdrop-blur-sm" onClick={onClose} />
      <div className={clsx('card relative z-10 w-full animate-fade-in p-5', width)}>
        <div className="mb-4 flex items-center justify-between">
          <h3 className="text-base font-semibold text-text">{title}</h3>
          <button className="btn-ghost -mr-2 h-8 w-8 !p-0" onClick={onClose}>
            <X size={18} />
          </button>
        </div>
        {children}
      </div>
    </div>
  )
}
