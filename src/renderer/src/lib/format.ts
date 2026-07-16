const CURRENCY_SYMBOLS: Record<string, string> = {
  usd: '$', eur: '€', gbp: '£', jpy: '¥', cny: '¥', inr: '₹', krw: '₩',
  rub: '₽', brl: 'R$', aud: 'A$', cad: 'C$', chf: 'Fr', try: '₺', zar: 'R'
}

export function currencySymbol(code: string): string {
  return CURRENCY_SYMBOLS[code?.toLowerCase()] ?? code?.toUpperCase() + ' '
}

export function formatCurrency(value: number | null | undefined, code = 'usd', opts?: { compact?: boolean }): string {
  if (value === null || value === undefined || Number.isNaN(value)) return '—'
  const sym = currencySymbol(code)
  const abs = Math.abs(value)
  if (opts?.compact && abs >= 1000) return `${value < 0 ? '-' : ''}${sym}${formatCompact(abs)}`
  const decimals = abs >= 1000 ? 2 : abs >= 1 ? 2 : abs >= 0.01 ? 4 : abs > 0 ? 8 : 2
  return `${value < 0 ? '-' : ''}${sym}${abs.toLocaleString(undefined, {
    minimumFractionDigits: decimals >= 4 ? 2 : 2,
    maximumFractionDigits: decimals
  })}`
}

export function formatCompact(value: number | null | undefined): string {
  if (value === null || value === undefined || Number.isNaN(value)) return '—'
  const abs = Math.abs(value)
  const sign = value < 0 ? '-' : ''
  if (abs >= 1e12) return `${sign}${(abs / 1e12).toFixed(2)}T`
  if (abs >= 1e9) return `${sign}${(abs / 1e9).toFixed(2)}B`
  if (abs >= 1e6) return `${sign}${(abs / 1e6).toFixed(2)}M`
  if (abs >= 1e3) return `${sign}${(abs / 1e3).toFixed(2)}K`
  return `${sign}${abs.toLocaleString(undefined, { maximumFractionDigits: 2 })}`
}

export function formatNumber(value: number | null | undefined, maxFrac = 4): string {
  if (value === null || value === undefined || Number.isNaN(value)) return '—'
  return value.toLocaleString(undefined, { maximumFractionDigits: maxFrac })
}

export function formatPercent(value: number | null | undefined, digits = 2): string {
  if (value === null || value === undefined || Number.isNaN(value)) return '—'
  const sign = value > 0 ? '+' : ''
  return `${sign}${value.toFixed(digits)}%`
}

export function changeClass(value: number | null | undefined): string {
  if (value === null || value === undefined || Number.isNaN(value)) return 'text-muted'
  if (value > 0) return 'text-up'
  if (value < 0) return 'text-down'
  return 'text-muted'
}

export function formatDate(ts: number, withTime = false): string {
  const d = new Date(ts)
  return withTime ? d.toLocaleString() : d.toLocaleDateString()
}

export function timeAgo(ts: number): string {
  const diff = Date.now() - ts
  const min = Math.floor(diff / 60000)
  if (min < 1) return 'just now'
  if (min < 60) return `${min}m ago`
  const hr = Math.floor(min / 60)
  if (hr < 24) return `${hr}h ago`
  const day = Math.floor(hr / 24)
  if (day < 30) return `${day}d ago`
  return formatDate(ts)
}
