import { BrowserWindow, Notification, app, ipcMain, shell } from 'electron'
import { EVENT_CHANNELS } from '@shared/ipc'
import type { AiChatRequest, AlertEvent, AppSettings, MarketQuery } from '@shared/types'

import { marketData } from './services/marketData'
import { getFearGreed } from './services/fearGreed'
import { getNews } from './services/news'
import * as ai from './services/ai'
import { getBalance } from './services/walletBalances'
import { computeAllHoldings, computeSummary, exportCsv } from './services/portfolioCalc'
import { AlertsEngine } from './services/alertsEngine'

import { portfolioRepo } from './database/repositories/portfolio'
import { watchlistRepo } from './database/repositories/watchlist'
import { alertsRepo } from './database/repositories/alerts'
import { newsRepo } from './database/repositories/news'
import { walletRepo } from './database/repositories/wallet'
import { calendarRepo } from './database/repositories/calendar'
import { settingsRepo } from './database/repositories/settings'

import { appLock } from './security/appLock'
import { exportBackup, importBackup } from './security/backup'
import { checkForUpdates } from './updater/index'
import { isValidAddress } from './services/walletBalances'
import { log } from './lib/logger'

/** Send an event to the renderer if the window is alive. */
function emit(win: BrowserWindow, channel: string, payload: unknown): void {
  if (!win.isDestroyed()) win.webContents.send(channel, payload)
}

/** Wrap a handler so thrown errors are logged and surfaced cleanly. */
function handle(channel: string, fn: (...args: never[]) => unknown): void {
  ipcMain.handle(channel, async (_e, ...args) => {
    try {
      return await fn(...(args as never[]))
    } catch (err) {
      log.warn(`ipc "${channel}" failed:`, (err as Error).message)
      throw new Error((err as Error).message)
    }
  })
}

let engine: AlertsEngine | null = null

export function registerIpc(win: BrowserWindow): void {
  /* ------------------------------ market ------------------------------ */
  handle('market:getMarkets', (q: MarketQuery) => marketData.getMarkets(q))
  handle('market:getCoin', (id: string) => marketData.getCoin(id))
  handle('market:getCoinChart', (id: string, days: number, vs: string) => marketData.getCoinChart(id, days, vs))
  handle('market:getGlobal', () => marketData.getGlobal())
  handle('market:getTrending', () => marketData.getTrending())
  handle('market:getFearGreed', () => getFearGreed())
  handle('market:getCategories', () => marketData.getCategories())
  handle('market:search', (q: string) => marketData.search(q))
  handle('market:getSupportedCurrencies', () => marketData.getSupportedCurrencies())
  handle('market:getSimplePrices', (ids: string[], vs: string) => marketData.getSimplePrices(ids, vs))

  /* ---------------------------- portfolio ----------------------------- */
  handle('portfolio:list', () => portfolioRepo.list())
  handle('portfolio:create', (name: string, base: string) => portfolioRepo.create(name, base))
  handle('portfolio:update', (id: number, patch: never) => portfolioRepo.update(id, patch))
  handle('portfolio:remove', (id: number) => (portfolioRepo.remove(id), { ok: true }))
  handle('portfolio:listTransactions', (id: number) => portfolioRepo.listTransactions(id))
  handle('portfolio:addTransaction', (tx: never) => portfolioRepo.addTransaction(tx))
  handle('portfolio:updateTransaction', (id: number, patch: never) => portfolioRepo.updateTransaction(id, patch))
  handle('portfolio:removeTransaction', (id: number) => (portfolioRepo.removeTransaction(id), { ok: true }))
  handle('portfolio:getSummary', (id: number, vs: string) => computeSummary(id, vs))
  handle('portfolio:listSnapshots', (id: number) => portfolioRepo.listSnapshots(id))
  handle('portfolio:snapshot', async (id: number, vs: string) => {
    const s = await computeSummary(id, vs)
    return portfolioRepo.addSnapshot(id, s.totalValue, s.totalCost)
  })
  handle('portfolio:exportCsv', (id: number) => ({ ok: true, data: exportCsv(id) }))
  handle('portfolio:getAllHoldings', (vs: string) => computeAllHoldings(vs))

  /* ---------------------------- watchlist ----------------------------- */
  handle('watchlist:list', () => watchlistRepo.list())
  handle('watchlist:create', (name: string, color: string) => watchlistRepo.create(name, color))
  handle('watchlist:update', (id: number, patch: never) => watchlistRepo.update(id, patch))
  handle('watchlist:remove', (id: number) => (watchlistRepo.remove(id), { ok: true }))
  handle('watchlist:listItems', (id: number) => watchlistRepo.listItems(id))
  handle('watchlist:addItem', (id: number, coinId: string, symbol: string) => watchlistRepo.addItem(id, coinId, symbol))
  handle('watchlist:updateItem', (id: number, patch: never) => watchlistRepo.updateItem(id, patch))
  handle('watchlist:removeItem', (id: number) => (watchlistRepo.removeItem(id), { ok: true }))

  /* ------------------------------ alerts ------------------------------ */
  handle('alerts:list', () => alertsRepo.list())
  handle('alerts:create', (input: never) => alertsRepo.create(input))
  handle('alerts:update', (id: number, patch: never) => alertsRepo.update(id, patch))
  handle('alerts:remove', (id: number) => (alertsRepo.remove(id), { ok: true }))

  /* ------------------------------- news ------------------------------- */
  handle('news:get', (category: string, refresh: boolean) => getNews(category, refresh))
  handle('news:listBookmarks', () => newsRepo.listBookmarks())
  handle('news:addBookmark', (item: never) => (newsRepo.addBookmark(item), { ok: true }))
  handle('news:removeBookmark', (id: string) => (newsRepo.removeBookmark(id), { ok: true }))

  /* -------------------------------- ai -------------------------------- */
  handle('ai:status', () => ai.getStatus())
  handle('ai:chat', (req: AiChatRequest) => {
    // Fire-and-forget: deltas stream via evt:ai-chunk.
    void ai.chat(req, (delta, done, error) =>
      emit(win, EVENT_CHANNELS.aiChunk, { requestId: req.requestId, delta, done, error })
    )
    return { ok: true }
  })
  handle('ai:cancel', (requestId: string) => ai.cancel(requestId))

  /* ------------------------------ wallet ------------------------------ */
  handle('wallet:list', () => walletRepo.list())
  handle('wallet:add', (label: string, address: string, chain: never) => {
    if (!isValidAddress(address, chain)) return { ok: false, error: 'Invalid address for the selected chain' }
    return { ok: true, data: walletRepo.add(label, address, chain) }
  })
  handle('wallet:remove', (id: number) => (walletRepo.remove(id), { ok: true }))
  handle('wallet:getBalance', (address: string, chain: never, vs: string) => getBalance(address, chain, vs))

  /* ----------------------------- calendar ----------------------------- */
  handle('calendar:list', () => calendarRepo.list())
  handle('calendar:create', (input: never) => calendarRepo.create(input))
  handle('calendar:update', (id: number, patch: never) => calendarRepo.update(id, patch))
  handle('calendar:remove', (id: number) => (calendarRepo.remove(id), { ok: true }))

  /* ----------------------------- settings ----------------------------- */
  handle('settings:get', () => settingsRepo.get())
  handle('settings:set', (patch: Partial<AppSettings>) => {
    const next = settingsRepo.set(patch)
    emit(win, EVENT_CHANNELS.settingsChanged, next)
    // Some settings affect the alerts cadence / auto-lock.
    engine?.start()
    appLock.resetAutoLock()
    return next
  })
  handle('settings:getDashboardLayout', () => settingsRepo.getDashboardLayout())
  handle('settings:setDashboardLayout', (layout: unknown) => (settingsRepo.setDashboardLayout(layout), { ok: true }))

  /* ----------------------------- security ----------------------------- */
  handle('security:hasPassword', () => appLock.hasPassword())
  handle('security:setPassword', (pw: string) => appLock.setPassword(pw))
  handle('security:changePassword', (cur: string, next: string) => appLock.changePassword(cur, next))
  handle('security:removePassword', (cur: string) => appLock.removePassword(cur))
  handle('security:unlock', (pw: string) => appLock.unlock(pw))
  handle('security:lock', () => appLock.lock())
  handle('security:isLocked', () => appLock.isLocked())

  /* ------------------------------- app -------------------------------- */
  handle('app:getVersion', () => app.getVersion())
  handle('app:checkForUpdates', async () => (await checkForUpdates(), { ok: true }))
  handle('app:exportBackup', () => exportBackup())
  handle('app:importBackup', () => importBackup())
  handle('app:openExternal', (url: string) => {
    if (/^https?:\/\//i.test(url)) void shell.openExternal(url)
  })
  handle('app:relaunch', () => {
    app.relaunch()
    app.exit(0)
  })

  /* --------------------------- event wiring --------------------------- */
  appLock.onChange((locked) => emit(win, EVENT_CHANNELS.appLocked, locked))

  engine = new AlertsEngine((event: AlertEvent) => {
    emit(win, EVENT_CHANNELS.alertTriggered, event)
    if (Notification.isSupported()) {
      new Notification({ title: 'Nexus Crypto alert', body: event.message }).show()
    }
  })
  engine.start()
}

export function disposeIpc(): void {
  engine?.stop()
  engine = null
}
