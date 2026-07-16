import { dialog } from 'electron'
import { readFileSync, writeFileSync } from 'fs'
import { getDb } from '../database/index'
import { log } from '../lib/logger'
import type { Result } from '@shared/types'

const BACKUP_TABLES = [
  'settings',
  'portfolios',
  'transactions',
  'portfolio_snapshots',
  'watchlists',
  'watchlist_items',
  'alerts',
  'news_bookmarks',
  'wallets',
  'calendar_events'
] as const

interface BackupFile {
  app: 'nexus-crypto'
  version: 1
  exportedAt: string
  tables: Record<string, unknown[]>
}

export async function exportBackup(): Promise<Result<string>> {
  const db = getDb()
  const tables: Record<string, unknown[]> = {}
  for (const t of BACKUP_TABLES) {
    // The app_password stays out of the backup so a copied backup can't leak it.
    if (t === 'settings') {
      tables[t] = db.prepare("SELECT key, value FROM settings WHERE key != 'app_password'").all()
    } else {
      tables[t] = db.prepare(`SELECT * FROM ${t}`).all()
    }
  }
  const payload: BackupFile = {
    app: 'nexus-crypto',
    version: 1,
    exportedAt: new Date().toISOString(),
    tables
  }

  const { canceled, filePath } = await dialog.showSaveDialog({
    title: 'Export Nexus Crypto backup',
    defaultPath: `nexus-backup-${new Date().toISOString().slice(0, 10)}.json`,
    filters: [{ name: 'JSON backup', extensions: ['json'] }]
  })
  if (canceled || !filePath) return { ok: false, error: 'Export cancelled' }

  try {
    writeFileSync(filePath, JSON.stringify(payload, null, 2), 'utf8')
    return { ok: true, data: filePath }
  } catch (err) {
    log.error('backup export failed:', err)
    return { ok: false, error: (err as Error).message }
  }
}

export async function importBackup(): Promise<Result<null>> {
  const { canceled, filePaths } = await dialog.showOpenDialog({
    title: 'Import Nexus Crypto backup',
    filters: [{ name: 'JSON backup', extensions: ['json'] }],
    properties: ['openFile']
  })
  if (canceled || !filePaths[0]) return { ok: false, error: 'Import cancelled' }

  try {
    const raw = readFileSync(filePaths[0], 'utf8')
    const parsed = JSON.parse(raw) as BackupFile
    if (parsed.app !== 'nexus-crypto') return { ok: false, error: 'Not a Nexus Crypto backup file' }

    const db = getDb()
    const restore = db.transaction(() => {
      for (const t of BACKUP_TABLES) {
        const rows = parsed.tables[t]
        if (!Array.isArray(rows)) continue
        if (t === 'settings') {
          for (const row of rows as { key: string; value: string }[]) {
            if (row.key === 'app_password') continue
            db.prepare(
              'INSERT INTO settings (key, value) VALUES (?, ?) ON CONFLICT(key) DO UPDATE SET value = excluded.value'
            ).run(row.key, row.value)
          }
          continue
        }
        db.prepare(`DELETE FROM ${t}`).run()
        for (const row of rows as Record<string, unknown>[]) {
          const cols = Object.keys(row)
          const placeholders = cols.map(() => '?').join(', ')
          db.prepare(`INSERT INTO ${t} (${cols.join(', ')}) VALUES (${placeholders})`).run(
            ...cols.map((c) => row[c] as never)
          )
        }
      }
    })
    restore()
    return { ok: true }
  } catch (err) {
    log.error('backup import failed:', err)
    return { ok: false, error: (err as Error).message }
  }
}
