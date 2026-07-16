import { contextBridge, ipcRenderer } from 'electron'
import { EVENT_CHANNELS } from '@shared/ipc'
import type { NexusAPI } from '@shared/ipc'

const invoke = <T>(channel: string, ...args: unknown[]): Promise<T> =>
  ipcRenderer.invoke(channel, ...args) as Promise<T>

function subscribe<T>(channel: string, cb: (payload: T) => void): () => void {
  const listener = (_e: Electron.IpcRendererEvent, payload: T): void => cb(payload)
  ipcRenderer.on(channel, listener)
  return () => ipcRenderer.removeListener(channel, listener)
}

const api: NexusAPI = {
  market: {
    getMarkets: (q) => invoke('market:getMarkets', q),
    getCoin: (id) => invoke('market:getCoin', id),
    getCoinChart: (id, days, vs) => invoke('market:getCoinChart', id, days, vs),
    getGlobal: () => invoke('market:getGlobal'),
    getTrending: () => invoke('market:getTrending'),
    getFearGreed: () => invoke('market:getFearGreed'),
    getCategories: () => invoke('market:getCategories'),
    search: (q) => invoke('market:search', q),
    getSupportedCurrencies: () => invoke('market:getSupportedCurrencies'),
    getSimplePrices: (ids, vs) => invoke('market:getSimplePrices', ids, vs)
  },
  portfolio: {
    list: () => invoke('portfolio:list'),
    create: (name, base) => invoke('portfolio:create', name, base),
    update: (id, patch) => invoke('portfolio:update', id, patch),
    remove: (id) => invoke('portfolio:remove', id),
    listTransactions: (id) => invoke('portfolio:listTransactions', id),
    addTransaction: (tx) => invoke('portfolio:addTransaction', tx),
    updateTransaction: (id, patch) => invoke('portfolio:updateTransaction', id, patch),
    removeTransaction: (id) => invoke('portfolio:removeTransaction', id),
    getSummary: (id, vs) => invoke('portfolio:getSummary', id, vs),
    listSnapshots: (id) => invoke('portfolio:listSnapshots', id),
    snapshot: (id, vs) => invoke('portfolio:snapshot', id, vs),
    exportCsv: (id) => invoke('portfolio:exportCsv', id),
    getAllHoldings: (vs) => invoke('portfolio:getAllHoldings', vs)
  },
  watchlist: {
    list: () => invoke('watchlist:list'),
    create: (name, color) => invoke('watchlist:create', name, color),
    update: (id, patch) => invoke('watchlist:update', id, patch),
    remove: (id) => invoke('watchlist:remove', id),
    listItems: (id) => invoke('watchlist:listItems', id),
    addItem: (id, coinId, symbol) => invoke('watchlist:addItem', id, coinId, symbol),
    updateItem: (id, patch) => invoke('watchlist:updateItem', id, patch),
    removeItem: (id) => invoke('watchlist:removeItem', id)
  },
  alerts: {
    list: () => invoke('alerts:list'),
    create: (input) => invoke('alerts:create', input),
    update: (id, patch) => invoke('alerts:update', id, patch),
    remove: (id) => invoke('alerts:remove', id)
  },
  news: {
    get: (category, refresh) => invoke('news:get', category, refresh),
    listBookmarks: () => invoke('news:listBookmarks'),
    addBookmark: (item) => invoke('news:addBookmark', item),
    removeBookmark: (id) => invoke('news:removeBookmark', id)
  },
  ai: {
    status: () => invoke('ai:status'),
    chat: (request) => invoke('ai:chat', request),
    cancel: (requestId) => invoke('ai:cancel', requestId)
  },
  wallet: {
    list: () => invoke('wallet:list'),
    add: (label, address, chain) => invoke('wallet:add', label, address, chain),
    remove: (id) => invoke('wallet:remove', id),
    getBalance: (address, chain, vs) => invoke('wallet:getBalance', address, chain, vs)
  },
  calendar: {
    list: () => invoke('calendar:list'),
    create: (input) => invoke('calendar:create', input),
    update: (id, patch) => invoke('calendar:update', id, patch),
    remove: (id) => invoke('calendar:remove', id)
  },
  settings: {
    get: () => invoke('settings:get'),
    set: (patch) => invoke('settings:set', patch),
    getDashboardLayout: () => invoke('settings:getDashboardLayout'),
    setDashboardLayout: (layout) => invoke('settings:setDashboardLayout', layout)
  },
  security: {
    hasPassword: () => invoke('security:hasPassword'),
    setPassword: (pw) => invoke('security:setPassword', pw),
    changePassword: (cur, next) => invoke('security:changePassword', cur, next),
    removePassword: (cur) => invoke('security:removePassword', cur),
    unlock: (pw) => invoke('security:unlock', pw),
    lock: () => invoke('security:lock'),
    isLocked: () => invoke('security:isLocked')
  },
  app: {
    getVersion: () => invoke('app:getVersion'),
    checkForUpdates: () => invoke('app:checkForUpdates'),
    exportBackup: () => invoke('app:exportBackup'),
    importBackup: () => invoke('app:importBackup'),
    openExternal: (url) => invoke('app:openExternal', url),
    relaunch: () => invoke('app:relaunch')
  },
  on: {
    alertTriggered: (cb) => subscribe(EVENT_CHANNELS.alertTriggered, cb),
    aiChunk: (cb) => subscribe(EVENT_CHANNELS.aiChunk, cb),
    updateStatus: (cb) => subscribe(EVENT_CHANNELS.updateStatus, cb),
    appLocked: (cb) => subscribe(EVENT_CHANNELS.appLocked, cb),
    settingsChanged: (cb) => subscribe(EVENT_CHANNELS.settingsChanged, cb)
  }
}

if (process.contextIsolated) {
  try {
    contextBridge.exposeInMainWorld('nexus', api)
  } catch (error) {
    // eslint-disable-next-line no-console
    console.error(error)
  }
} else {
  // Fallback (should not happen — context isolation is always on).
  ;(globalThis as unknown as { nexus: NexusAPI }).nexus = api
}
