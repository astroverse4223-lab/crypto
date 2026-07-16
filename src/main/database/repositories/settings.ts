import { getDb } from '../index'
import { DEFAULT_SETTINGS, DEFAULT_DASHBOARD_LAYOUT } from '@shared/constants'
import type { AppSettings } from '@shared/types'

function readKey<T>(key: string, fallback: T): T {
  const row = getDb().prepare('SELECT value FROM settings WHERE key = ?').get(key) as
    | { value: string }
    | undefined
  if (!row) return fallback
  try {
    return JSON.parse(row.value) as T
  } catch {
    return fallback
  }
}

function writeKey(key: string, value: unknown): void {
  getDb()
    .prepare(
      'INSERT INTO settings (key, value) VALUES (?, ?) ON CONFLICT(key) DO UPDATE SET value = excluded.value'
    )
    .run(key, JSON.stringify(value))
}

const SETTINGS_KEY = 'app_settings'
const LAYOUT_KEY = 'dashboard_layout'

export const settingsRepo = {
  get(): AppSettings {
    const stored = readKey<Partial<AppSettings>>(SETTINGS_KEY, {})
    return { ...DEFAULT_SETTINGS, ...stored }
  },
  set(patch: Partial<AppSettings>): AppSettings {
    const next = { ...settingsRepo.get(), ...patch }
    writeKey(SETTINGS_KEY, next)
    return next
  },
  getDashboardLayout(): unknown {
    return readKey<unknown>(LAYOUT_KEY, DEFAULT_DASHBOARD_LAYOUT)
  },
  setDashboardLayout(layout: unknown): void {
    writeKey(LAYOUT_KEY, layout)
  },
  // Generic helpers reused by the security module for the password hash etc.
  readRaw<T>(key: string, fallback: T): T {
    return readKey<T>(key, fallback)
  },
  writeRaw(key: string, value: unknown): void {
    writeKey(key, value)
  },
  deleteRaw(key: string): void {
    getDb().prepare('DELETE FROM settings WHERE key = ?').run(key)
  }
}
