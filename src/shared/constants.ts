import type { AppSettings } from './types'

export const APP_NAME = 'Nexus Crypto'

export const DEFAULT_SETTINGS: AppSettings = {
  theme: 'dark',
  accent: 'violet',
  baseCurrency: 'usd',
  fontScale: 1,
  compactMode: false,
  autoLockMinutes: 0,
  refreshIntervalSec: 60,
  showSparklines: true,
  newsSources: ['coindesk', 'cointelegraph', 'decrypt', 'bitcoinmagazine'],
  aiModel: '',
  aiHost: 'http://127.0.0.1:11434',
  coingeckoApiKey: '',
  onboarded: false
}

/** Accent presets: [name] -> rgb triples (space separated) used as CSS vars. */
export const ACCENTS: Record<string, { accent: string; fg: string; label: string }> = {
  violet: { accent: '139 92 246', fg: '255 255 255', label: 'Violet' },
  blue: { accent: '59 130 246', fg: '255 255 255', label: 'Blue' },
  emerald: { accent: '16 185 129', fg: '255 255 255', label: 'Emerald' },
  amber: { accent: '245 158 11', fg: '20 20 20', label: 'Amber' },
  rose: { accent: '244 63 94', fg: '255 255 255', label: 'Rose' },
  cyan: { accent: '6 182 212', fg: '10 10 10', label: 'Cyan' },
  orange: { accent: '249 115 22', fg: '255 255 255', label: 'Orange' },
  fuchsia: { accent: '217 70 239', fg: '255 255 255', label: 'Fuchsia' }
}

export const FIAT_CURRENCIES = [
  'usd', 'eur', 'gbp', 'jpy', 'aud', 'cad', 'chf', 'cny', 'inr', 'brl', 'krw', 'rub', 'try', 'zar'
]

export const DASHBOARD_WIDGETS = [
  { id: 'portfolio', title: 'Portfolio Summary' },
  { id: 'market', title: 'Market Overview' },
  { id: 'watchlist', title: 'Watchlist' },
  { id: 'gainers', title: 'Top Gainers' },
  { id: 'losers', title: 'Top Losers' },
  { id: 'trending', title: 'Trending' },
  { id: 'fearGreed', title: 'Fear & Greed' },
  { id: 'global', title: 'Global Market Cap' },
  { id: 'dominance', title: 'BTC / ETH Dominance' },
  { id: 'volume', title: '24h Volume' },
  { id: 'news', title: 'Latest News' }
] as const

export type DashboardWidgetId = (typeof DASHBOARD_WIDGETS)[number]['id']

export interface DashboardWidgetConfig {
  id: DashboardWidgetId
  visible: boolean
  size: 'sm' | 'md' | 'lg'
  order: number
}

export const DEFAULT_DASHBOARD_LAYOUT: DashboardWidgetConfig[] = [
  { id: 'portfolio', visible: true, size: 'lg', order: 0 },
  { id: 'fearGreed', visible: true, size: 'sm', order: 1 },
  { id: 'global', visible: true, size: 'sm', order: 2 },
  { id: 'dominance', visible: true, size: 'sm', order: 3 },
  { id: 'market', visible: true, size: 'lg', order: 4 },
  { id: 'watchlist', visible: true, size: 'md', order: 5 },
  { id: 'trending', visible: true, size: 'md', order: 6 },
  { id: 'gainers', visible: true, size: 'sm', order: 7 },
  { id: 'losers', visible: true, size: 'sm', order: 8 },
  { id: 'volume', visible: true, size: 'sm', order: 9 },
  { id: 'news', visible: true, size: 'md', order: 10 }
]

export const NEWS_CATEGORIES = [
  'all',
  'markets',
  'bitcoin',
  'ethereum',
  'defi',
  'regulation',
  'technology'
] as const

export const COIN_CATEGORY_FILTERS = [
  { id: '', label: 'All' },
  { id: 'layer-1', label: 'Layer 1' },
  { id: 'decentralized-finance-defi', label: 'DeFi' },
  { id: 'artificial-intelligence', label: 'AI' },
  { id: 'gaming', label: 'Gaming' },
  { id: 'meme-token', label: 'Meme' },
  { id: 'stablecoins', label: 'Stablecoins' },
  { id: 'exchange-based-tokens', label: 'Exchange' },
  { id: 'non-fungible-tokens-nft', label: 'NFT' },
  { id: 'real-world-assets-rwa', label: 'RWA' }
]
