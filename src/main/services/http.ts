import { log } from '../lib/logger'

/**
 * Small fetch wrapper with a timeout, JSON parsing, a descriptive error and a
 * lightweight request queue so we never hammer a public API with bursts.
 */
class RequestQueue {
  private queue: (() => void)[] = []
  private active = 0

  constructor(private concurrency: number, private minGapMs: number) {}

  private lastStart = 0

  run<T>(task: () => Promise<T>): Promise<T> {
    return new Promise<T>((resolve, reject) => {
      const exec = async (): Promise<void> => {
        this.active++
        const wait = Math.max(0, this.minGapMs - (Date.now() - this.lastStart))
        if (wait > 0) await new Promise((r) => setTimeout(r, wait))
        this.lastStart = Date.now()
        try {
          resolve(await task())
        } catch (e) {
          reject(e)
        } finally {
          this.active--
          this.next()
        }
      }
      if (this.active < this.concurrency) exec()
      else this.queue.push(exec)
    })
  }

  private next(): void {
    if (this.active < this.concurrency) {
      const job = this.queue.shift()
      if (job) job()
    }
  }
}

export const coingeckoQueue = new RequestQueue(2, 1200)

export interface FetchOptions {
  timeoutMs?: number
  headers?: Record<string, string>
  method?: string
  body?: string
}

export async function fetchJson<T>(url: string, opts: FetchOptions = {}): Promise<T> {
  const controller = new AbortController()
  const timeout = setTimeout(() => controller.abort(), opts.timeoutMs ?? 15000)
  try {
    const res = await fetch(url, {
      method: opts.method ?? 'GET',
      headers: {
        Accept: 'application/json',
        'User-Agent': 'NexusCrypto/0.1 (desktop)',
        ...opts.headers
      },
      body: opts.body,
      signal: controller.signal
    })
    if (!res.ok) {
      const text = await res.text().catch(() => '')
      throw new Error(`HTTP ${res.status} ${res.statusText} for ${url}${text ? ` — ${text.slice(0, 160)}` : ''}`)
    }
    return (await res.json()) as T
  } catch (err) {
    log.warn('fetchJson failed:', (err as Error).message)
    throw err
  } finally {
    clearTimeout(timeout)
  }
}

export async function fetchText(url: string, opts: FetchOptions = {}): Promise<string> {
  const controller = new AbortController()
  const timeout = setTimeout(() => controller.abort(), opts.timeoutMs ?? 15000)
  try {
    const res = await fetch(url, {
      headers: { 'User-Agent': 'NexusCrypto/0.1 (desktop)', ...opts.headers },
      signal: controller.signal
    })
    if (!res.ok) throw new Error(`HTTP ${res.status} for ${url}`)
    return await res.text()
  } finally {
    clearTimeout(timeout)
  }
}
