import { app, shell, BrowserWindow, session } from 'electron'
import { join } from 'path'
import { electronApp, is, optimizer } from '@electron-toolkit/utils'

import { initDatabase, closeDatabase } from './database/index'
import { registerIpc, disposeIpc } from './ipc'
import { appLock } from './security/appLock'
import { initUpdater, checkForUpdates } from './updater/index'
import { EVENT_CHANNELS } from '@shared/ipc'
import { log } from './lib/logger'

let mainWindow: BrowserWindow | null = null

function contentSecurityPolicy(): string {
  // In dev, Vite's HMR needs inline scripts + a websocket connection.
  const scriptSrc = is.dev ? "script-src 'self' 'unsafe-inline' 'unsafe-eval'" : "script-src 'self'"
  const connectSrc = is.dev
    ? "connect-src 'self' ws: http://localhost:* http://127.0.0.1:*"
    : "connect-src 'self'"
  return [
    "default-src 'self'",
    scriptSrc,
    "style-src 'self' 'unsafe-inline'",
    'img-src \'self\' data: https:',
    "font-src 'self' data:",
    connectSrc,
    "object-src 'none'",
    "base-uri 'self'",
    "frame-src 'none'"
  ].join('; ')
}

function createWindow(): void {
  mainWindow = new BrowserWindow({
    width: 1360,
    height: 880,
    minWidth: 1024,
    minHeight: 680,
    show: false,
    backgroundColor: '#0b0b12',
    autoHideMenuBar: true,
    title: 'Nexus Crypto',
    titleBarStyle: 'default',
    webPreferences: {
      preload: join(__dirname, '../preload/index.js'),
      sandbox: true,
      contextIsolation: true,
      nodeIntegration: false,
      webviewTag: false,
      spellcheck: false
    }
  })

  mainWindow.on('ready-to-show', () => {
    mainWindow?.show()
    // Notify the renderer of the initial lock state once it can receive it.
    mainWindow?.webContents.send(EVENT_CHANNELS.appLocked, appLock.isLocked())
  })

  // Open external links in the OS browser, never inside the app.
  mainWindow.webContents.setWindowOpenHandler(({ url }) => {
    if (/^https?:\/\//i.test(url)) void shell.openExternal(url)
    return { action: 'deny' }
  })

  // Block in-app navigation to arbitrary origins (defence in depth).
  mainWindow.webContents.on('will-navigate', (event, url) => {
    const allowed = is.dev ? process.env['ELECTRON_RENDERER_URL'] : undefined
    if (allowed && url.startsWith(allowed)) return
    if (url.startsWith('file://')) return
    event.preventDefault()
    if (/^https?:\/\//i.test(url)) void shell.openExternal(url)
  })

  if (is.dev && process.env['ELECTRON_RENDERER_URL']) {
    mainWindow.loadURL(process.env['ELECTRON_RENDERER_URL'])
  } else {
    mainWindow.loadFile(join(__dirname, '../renderer/index.html'))
  }
}

// Single-instance lock — focus the existing window instead of opening another.
const gotLock = app.requestSingleInstanceLock()
if (!gotLock) {
  app.quit()
} else {
  app.on('second-instance', () => {
    if (mainWindow) {
      if (mainWindow.isMinimized()) mainWindow.restore()
      mainWindow.focus()
    }
  })

  app.whenReady().then(() => {
    electronApp.setAppUserModelId('com.nexuscrypto.app')

    // Apply the Content-Security-Policy to every response.
    session.defaultSession.webRequest.onHeadersReceived((details, callback) => {
      callback({
        responseHeaders: {
          ...details.responseHeaders,
          'Content-Security-Policy': [contentSecurityPolicy()]
        }
      })
    })

    // Initialise data + security before opening the window.
    try {
      initDatabase(join(app.getPath('userData'), 'nexus.sqlite'))
      appLock.initialize()
      appLock.resetAutoLock()
    } catch (err) {
      log.error('Fatal: database init failed', err)
    }

    app.on('browser-window-created', (_, window) => {
      optimizer.watchWindowShortcuts(window)
    })

    createWindow()

    if (mainWindow) {
      registerIpc(mainWindow)
      initUpdater((status) => mainWindow?.webContents.send(EVENT_CHANNELS.updateStatus, status))
      // Check for updates a little after launch (no-op in dev).
      setTimeout(() => void checkForUpdates(), 5000)
    }

    app.on('activate', () => {
      if (BrowserWindow.getAllWindows().length === 0) createWindow()
    })
  })
}

app.on('window-all-closed', () => {
  if (process.platform !== 'darwin') app.quit()
})

app.on('before-quit', () => {
  disposeIpc()
  closeDatabase()
})
