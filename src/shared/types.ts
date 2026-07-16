/**
 * Shared domain types used across main, preload and renderer.
 * Keep this file free of any Node or DOM specific imports.
 */

/* ----------------------------- Market data ----------------------------- */

export interface Coin {
  id: string
  symbol: string
  name: string
  image: string
  currentPrice: number
  marketCap: number
  marketCapRank: number | null
  fullyDilutedValuation: number | null
  totalVolume: number
  high24h: number | null
  low24h: number | null
  priceChange24h: number | null
  priceChangePercentage24h: number | null
  priceChangePercentage7d: number | null
  priceChangePercentage30d: number | null
  circulatingSupply: number | null
  totalSupply: number | null
  maxSupply: number | null
  ath: number | null
  athChangePercentage: number | null
  atl: number | null
  lastUpdated: string | null
  sparkline7d: number[] | null
}

export interface MarketQuery {
  vsCurrency?: string
  perPage?: number
  page?: number
  order?: string
  category?: string
  ids?: string[]
  sparkline?: boolean
}

export interface GlobalMarketData {
  totalMarketCap: number
  totalVolume: number
  marketCapChangePercentage24h: number
  btcDominance: number
  ethDominance: number
  activeCryptocurrencies: number
  markets: number
  updatedAt: number
}

export interface TrendingCoin {
  id: string
  symbol: string
  name: string
  thumb: string
  marketCapRank: number | null
  priceBtc: number | null
  score: number
}

export interface FearGreed {
  value: number
  classification: string
  timestamp: number
  previous?: { value: number; classification: string }
}

export interface CoinCategory {
  id: string
  name: string
}

export interface ChartPoint {
  time: number // unix seconds
  value: number
}

export interface OhlcPoint {
  time: number // unix seconds
  open: number
  high: number
  low: number
  close: number
}

export interface CoinChart {
  prices: ChartPoint[]
  volumes: ChartPoint[]
  ohlc?: OhlcPoint[]
}

export interface CoinDetail extends Coin {
  description: string | null
  homepage: string | null
  categories: string[]
  genesisDate: string | null
  hashingAlgorithm: string | null
  links: { twitter?: string; reddit?: string; github?: string }
}

export interface SearchResult {
  coins: { id: string; symbol: string; name: string; thumb: string; marketCapRank: number | null }[]
}

/* ------------------------------ Portfolio ------------------------------ */

export interface Portfolio {
  id: number
  name: string
  baseCurrency: string
  createdAt: number
  updatedAt: number
}

export type TransactionType = 'buy' | 'sell' | 'transfer_in' | 'transfer_out'

export interface Transaction {
  id: number
  portfolioId: number
  coinId: string
  symbol: string
  type: TransactionType
  quantity: number
  pricePerCoin: number // in the portfolio base currency
  fee: number
  timestamp: number
  notes: string | null
  tags: string | null // comma separated
}

export interface HoldingSummary {
  coinId: string
  symbol: string
  name: string
  image: string
  quantity: number
  avgCost: number
  costBasis: number
  currentPrice: number
  currentValue: number
  unrealizedPnl: number
  unrealizedPnlPct: number
  realizedPnl: number
  allocationPct: number
}

export interface PortfolioSummary {
  portfolioId: number
  baseCurrency: string
  totalValue: number
  totalCost: number
  totalUnrealizedPnl: number
  totalUnrealizedPnlPct: number
  totalRealizedPnl: number
  change24h: number
  change24hPct: number
  holdings: HoldingSummary[]
}

export interface PortfolioSnapshot {
  id: number
  portfolioId: number
  timestamp: number
  totalValue: number
  totalCost: number
}

/* ------------------------------ Watchlist ------------------------------ */

export interface Watchlist {
  id: number
  name: string
  color: string
  sortOrder: number
  createdAt: number
}

export interface WatchlistItem {
  id: number
  watchlistId: number
  coinId: string
  symbol: string
  notes: string | null
  tags: string | null
  sortOrder: number
}

/* -------------------------------- Alerts ------------------------------- */

export type AlertKind =
  | 'price_above'
  | 'price_below'
  | 'percent_change'
  | 'volume_spike'
  | 'portfolio_value'

export interface Alert {
  id: number
  coinId: string | null
  symbol: string | null
  kind: AlertKind
  threshold: number
  vsCurrency: string
  enabled: boolean
  repeat: boolean
  note: string | null
  lastTriggered: number | null
  createdAt: number
}

export interface AlertEvent {
  alert: Alert
  message: string
  value: number
  triggeredAt: number
}

/* --------------------------------- News -------------------------------- */

export interface NewsItem {
  id: string
  title: string
  link: string
  source: string
  category: string
  summary: string
  publishedAt: number
  imageUrl: string | null
}

export interface NewsBookmark extends NewsItem {
  bookmarkedAt: number
}

/* ---------------------------------- AI --------------------------------- */

export interface AiStatus {
  available: boolean
  host: string
  models: string[]
  error?: string
}

export interface AiMessage {
  role: 'system' | 'user' | 'assistant'
  content: string
}

export interface AiChatRequest {
  requestId: string
  model: string
  messages: AiMessage[]
}

export interface AiChunk {
  requestId: string
  delta: string
  done: boolean
  error?: string
}

/* ------------------------------- Wallet (watch-only) ------------------- */

export type WalletChain = 'ethereum' | 'bitcoin' | 'solana'

export interface WatchedWallet {
  id: number
  label: string
  address: string
  chain: WalletChain
  createdAt: number
}

export interface WalletBalance {
  address: string
  chain: WalletChain
  nativeSymbol: string
  nativeBalance: number
  fiatValue: number | null
  updatedAt: number
  error?: string
}

/* ------------------------------- Calendar ------------------------------ */

export interface CalendarEvent {
  id: number
  title: string
  description: string | null
  category: string
  date: number
  coinId: string | null
  reminder: boolean
  createdAt: number
}

/* ------------------------------- Settings ------------------------------ */

export type ThemeMode = 'dark' | 'light' | 'system'

export interface AppSettings {
  theme: ThemeMode
  accent: string
  baseCurrency: string
  fontScale: number
  compactMode: boolean
  autoLockMinutes: number // 0 = disabled
  refreshIntervalSec: number
  showSparklines: boolean
  newsSources: string[]
  aiModel: string
  aiHost: string
  coingeckoApiKey: string
  onboarded: boolean
}

/* --------------------------------- Misc -------------------------------- */

export interface UpdateStatus {
  status: 'checking' | 'available' | 'not-available' | 'downloading' | 'downloaded' | 'error'
  version?: string
  percent?: number
  message?: string
}

export interface Result<T> {
  ok: boolean
  data?: T
  error?: string
}
