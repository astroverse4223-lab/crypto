import { log } from '../lib/logger'

interface Entry<T> {
  value: T
  expires: number
}

/**
 * Simple in-memory TTL cache with stale-while-error fallback. Market data is
 * cached aggressively to respect the free CoinGecko rate limit and to keep the
 * UI responsive / partly usable offline.
 */
class TtlCache {
  private store = new Map<string, Entry<unknown>>()

  get<T>(key: string): T | undefined {
    const e = this.store.get(key)
    if (!e) return undefined
    if (e.expires < Date.now()) return undefined
    return e.value as T
  }

  /** Return a value even if expired (used as a fallback when the network fails). */
  getStale<T>(key: string): T | undefined {
    return this.store.get(key)?.value as T | undefined
  }

  set<T>(key: string, value: T, ttlMs: number): void {
    this.store.set(key, { value, expires: Date.now() + ttlMs })
  }

  /**
   * Fetch-through helper: return cached value if fresh, otherwise run the
   * loader. On loader failure, fall back to stale cache if present.
   */
  async wrap<T>(key: string, ttlMs: number, loader: () => Promise<T>): Promise<T> {
    const fresh = this.get<T>(key)
    if (fresh !== undefined) return fresh
    try {
      const value = await loader()
      this.set(key, value, ttlMs)
      return value
    } catch (err) {
      const stale = this.getStale<T>(key)
      if (stale !== undefined) {
        log.warn(`cache: loader for "${key}" failed, serving stale data`, (err as Error).message)
        return stale
      }
      throw err
    }
  }

  invalidate(prefix?: string): void {
    if (!prefix) {
      this.store.clear()
      return
    }
    for (const k of this.store.keys()) if (k.startsWith(prefix)) this.store.delete(k)
  }
}

export const cache = new TtlCache()
