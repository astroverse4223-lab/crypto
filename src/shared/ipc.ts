import type {
  Alert,
  AiChatRequest,
  AiStatus,
  AppSettings,
  CalendarEvent,
  Coin,
  CoinCategory,
  CoinChart,
  CoinDetail,
  FearGreed,
  GlobalMarketData,
  HoldingSummary,
  MarketQuery,
  NewsBookmark,
  NewsItem,
  Portfolio,
  PortfolioSnapshot,
  PortfolioSummary,
  Result,
  SearchResult,
  Transaction,
  TrendingCoin,
  UpdateStatus,
  WalletBalance,
  WatchedWallet,
  Watchlist,
  WatchlistItem
} from './types'

/**
 * Channel names for one-way events pushed from main -> renderer.
 * Request/response calls use ipcMain.handle keyed by the method path
 * (e.g. `market:getMarkets`), generated from the API surface below.
 */
export const EVENT_CHANNELS = {
  alertTriggered: 'evt:alert-triggered',
  aiChunk: 'evt:ai-chunk',
  updateStatus: 'evt:update-status',
  appLocked: 'evt:app-locked',
  settingsChanged: 'evt:settings-changed'
} as const

/** The full API surface exposed to the renderer through the contextBridge. */
export interface NexusAPI {
  market: {
    getMarkets(query: MarketQuery): Promise<Coin[]>
    getCoin(id: string): Promise<CoinDetail>
    getCoinChart(id: string, days: number, vsCurrency: string): Promise<CoinChart>
    getGlobal(): Promise<GlobalMarketData>
    getTrending(): Promise<TrendingCoin[]>
    getFearGreed(): Promise<FearGreed | null>
    getCategories(): Promise<CoinCategory[]>
    search(query: string): Promise<SearchResult>
    getSupportedCurrencies(): Promise<string[]>
    getSimplePrices(ids: string[], vsCurrency: string): Promise<Record<string, number>>
  }
  portfolio: {
    list(): Promise<Portfolio[]>
    create(name: string, baseCurrency: string): Promise<Portfolio>
    update(id: number, patch: Partial<Pick<Portfolio, 'name' | 'baseCurrency'>>): Promise<Portfolio>
    remove(id: number): Promise<Result<null>>
    listTransactions(portfolioId: number): Promise<Transaction[]>
    addTransaction(tx: Omit<Transaction, 'id'>): Promise<Transaction>
    updateTransaction(id: number, patch: Partial<Transaction>): Promise<Transaction>
    removeTransaction(id: number): Promise<Result<null>>
    getSummary(portfolioId: number, vsCurrency: string): Promise<PortfolioSummary>
    listSnapshots(portfolioId: number): Promise<PortfolioSnapshot[]>
    snapshot(portfolioId: number, vsCurrency: string): Promise<PortfolioSnapshot>
    exportCsv(portfolioId: number): Promise<Result<string>>
    getAllHoldings(vsCurrency: string): Promise<HoldingSummary[]>
  }
  watchlist: {
    list(): Promise<Watchlist[]>
    create(name: string, color: string): Promise<Watchlist>
    update(id: number, patch: Partial<Pick<Watchlist, 'name' | 'color' | 'sortOrder'>>): Promise<Watchlist>
    remove(id: number): Promise<Result<null>>
    listItems(watchlistId: number): Promise<WatchlistItem[]>
    addItem(watchlistId: number, coinId: string, symbol: string): Promise<WatchlistItem>
    updateItem(id: number, patch: Partial<Pick<WatchlistItem, 'notes' | 'tags' | 'sortOrder'>>): Promise<WatchlistItem>
    removeItem(id: number): Promise<Result<null>>
  }
  alerts: {
    list(): Promise<Alert[]>
    create(input: Omit<Alert, 'id' | 'createdAt' | 'lastTriggered'>): Promise<Alert>
    update(id: number, patch: Partial<Alert>): Promise<Alert>
    remove(id: number): Promise<Result<null>>
  }
  news: {
    get(category: string, refresh: boolean): Promise<NewsItem[]>
    listBookmarks(): Promise<NewsBookmark[]>
    addBookmark(item: NewsItem): Promise<Result<null>>
    removeBookmark(id: string): Promise<Result<null>>
  }
  ai: {
    status(): Promise<AiStatus>
    chat(request: AiChatRequest): Promise<Result<null>> // streams via evt:ai-chunk
    cancel(requestId: string): Promise<void>
  }
  wallet: {
    list(): Promise<WatchedWallet[]>
    add(label: string, address: string, chain: WatchedWallet['chain']): Promise<Result<WatchedWallet>>
    remove(id: number): Promise<Result<null>>
    getBalance(address: string, chain: WatchedWallet['chain'], vsCurrency: string): Promise<WalletBalance>
  }
  calendar: {
    list(): Promise<CalendarEvent[]>
    create(input: Omit<CalendarEvent, 'id' | 'createdAt'>): Promise<CalendarEvent>
    update(id: number, patch: Partial<CalendarEvent>): Promise<CalendarEvent>
    remove(id: number): Promise<Result<null>>
  }
  settings: {
    get(): Promise<AppSettings>
    set(patch: Partial<AppSettings>): Promise<AppSettings>
    getDashboardLayout(): Promise<unknown>
    setDashboardLayout(layout: unknown): Promise<Result<null>>
  }
  security: {
    hasPassword(): Promise<boolean>
    setPassword(password: string): Promise<Result<null>>
    changePassword(current: string, next: string): Promise<Result<null>>
    removePassword(current: string): Promise<Result<null>>
    unlock(password: string): Promise<Result<null>>
    lock(): Promise<void>
    isLocked(): Promise<boolean>
  }
  app: {
    getVersion(): Promise<string>
    checkForUpdates(): Promise<Result<null>>
    exportBackup(): Promise<Result<string>>
    importBackup(): Promise<Result<null>>
    openExternal(url: string): Promise<void>
    relaunch(): Promise<void>
  }
  /** Event subscriptions (main -> renderer). Returns an unsubscribe fn. */
  on: {
    alertTriggered(cb: (e: import('./types').AlertEvent) => void): () => void
    aiChunk(cb: (e: import('./types').AiChunk) => void): () => void
    updateStatus(cb: (e: UpdateStatus) => void): () => void
    appLocked(cb: (locked: boolean) => void): () => void
    settingsChanged(cb: (s: AppSettings) => void): () => void
  }
}
