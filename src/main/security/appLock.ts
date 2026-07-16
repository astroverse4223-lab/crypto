import { settingsRepo } from '../database/repositories/settings'
import { hashPassword, verifyPassword, type PasswordRecord } from './crypto'
import type { Result } from '@shared/types'

const PW_KEY = 'app_password'

type LockListener = (locked: boolean) => void

class AppLock {
  private locked = false
  private listeners = new Set<LockListener>()
  private autoLockTimer: NodeJS.Timeout | null = null

  hasPassword(): boolean {
    return settingsRepo.readRaw<PasswordRecord | null>(PW_KEY, null) !== null
  }

  isLocked(): boolean {
    return this.locked && this.hasPassword()
  }

  /** Called on startup: if a password exists, begin locked. */
  initialize(): void {
    this.locked = this.hasPassword()
    this.emit()
  }

  setPassword(password: string): Result<null> {
    if (password.length < 4) return { ok: false, error: 'Password must be at least 4 characters' }
    settingsRepo.writeRaw(PW_KEY, hashPassword(password))
    this.locked = false
    this.emit()
    return { ok: true }
  }

  changePassword(current: string, next: string): Result<null> {
    const record = settingsRepo.readRaw<PasswordRecord | null>(PW_KEY, null)
    if (!record) return this.setPassword(next)
    if (!verifyPassword(current, record)) return { ok: false, error: 'Current password is incorrect' }
    return this.setPassword(next)
  }

  removePassword(current: string): Result<null> {
    const record = settingsRepo.readRaw<PasswordRecord | null>(PW_KEY, null)
    if (record && !verifyPassword(current, record)) return { ok: false, error: 'Current password is incorrect' }
    settingsRepo.deleteRaw(PW_KEY)
    this.locked = false
    this.emit()
    return { ok: true }
  }

  unlock(password: string): Result<null> {
    const record = settingsRepo.readRaw<PasswordRecord | null>(PW_KEY, null)
    if (!record) {
      this.locked = false
      this.emit()
      return { ok: true }
    }
    if (!verifyPassword(password, record)) return { ok: false, error: 'Incorrect password' }
    this.locked = false
    this.emit()
    this.resetAutoLock()
    return { ok: true }
  }

  lock(): void {
    if (!this.hasPassword()) return
    this.locked = true
    this.emit()
  }

  /** Restart the inactivity timer according to the current setting. */
  resetAutoLock(): void {
    if (this.autoLockTimer) clearTimeout(this.autoLockTimer)
    const minutes = settingsRepo.get().autoLockMinutes
    if (!minutes || !this.hasPassword()) return
    this.autoLockTimer = setTimeout(() => this.lock(), minutes * 60_000)
  }

  onChange(listener: LockListener): () => void {
    this.listeners.add(listener)
    return () => this.listeners.delete(listener)
  }

  private emit(): void {
    for (const l of this.listeners) l(this.isLocked())
  }
}

export const appLock = new AppLock()
