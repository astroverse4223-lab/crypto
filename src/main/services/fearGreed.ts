import { cache } from './cache'
import { fetchJson } from './http'
import type { FearGreed } from '@shared/types'

/** Fear & Greed Index from alternative.me (free, no key). */
export async function getFearGreed(): Promise<FearGreed | null> {
  return cache.wrap('fear_greed', 30 * 60_000, async () => {
    const r = await fetchJson<{ data: { value: string; value_classification: string; timestamp: string }[] }>(
      'https://api.alternative.me/fng/?limit=2'
    )
    if (!r.data?.length) return null
    const [cur, prev] = r.data
    return {
      value: Number(cur.value),
      classification: cur.value_classification,
      timestamp: Number(cur.timestamp) * 1000,
      previous: prev
        ? { value: Number(prev.value), classification: prev.value_classification }
        : undefined
    }
  }).catch(() => null)
}
