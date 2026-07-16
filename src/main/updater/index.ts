import { autoUpdater } from 'electron-updater'
import { is } from '@electron-toolkit/utils'
import { log } from '../lib/logger'
import type { UpdateStatus } from '@shared/types'

type StatusEmit = (status: UpdateStatus) => void

let emit: StatusEmit = () => {}

export function initUpdater(onStatus: StatusEmit): void {
  emit = onStatus
  autoUpdater.autoDownload = true
  autoUpdater.autoInstallOnAppQuit = true
  autoUpdater.logger = null

  autoUpdater.on('checking-for-update', () => emit({ status: 'checking' }))
  autoUpdater.on('update-available', (info) => emit({ status: 'available', version: info.version }))
  autoUpdater.on('update-not-available', () => emit({ status: 'not-available' }))
  autoUpdater.on('download-progress', (p) => emit({ status: 'downloading', percent: Math.round(p.percent) }))
  autoUpdater.on('update-downloaded', (info) =>
    emit({ status: 'downloaded', version: info.version, message: 'Update ready — restart to install' })
  )
  autoUpdater.on('error', (err) => emit({ status: 'error', message: err.message }))
}

export async function checkForUpdates(): Promise<void> {
  if (is.dev) {
    // In dev there is usually no real feed; report gracefully.
    emit({ status: 'not-available', message: 'Updates are disabled in development' })
    return
  }
  try {
    await autoUpdater.checkForUpdates()
  } catch (err) {
    log.warn('update check failed:', (err as Error).message)
    emit({ status: 'error', message: (err as Error).message })
  }
}

export function quitAndInstall(): void {
  autoUpdater.quitAndInstall()
}
