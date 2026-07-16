import { createHash } from 'crypto'
import Parser from 'rss-parser'
import { cache } from './cache'
import { log } from '../lib/logger'
import type { NewsItem } from '@shared/types'

const parser = new Parser({
  timeout: 15000,
  headers: { 'User-Agent': 'NexusCrypto/0.1 (desktop)' }
})

interface Feed {
  source: string
  label: string
  url: string
  category: string
}

const FEEDS: Feed[] = [
  { source: 'coindesk', label: 'CoinDesk', url: 'https://www.coindesk.com/arc/outboundfeeds/rss/', category: 'markets' },
  { source: 'cointelegraph', label: 'Cointelegraph', url: 'https://cointelegraph.com/rss', category: 'markets' },
  { source: 'decrypt', label: 'Decrypt', url: 'https://decrypt.co/feed', category: 'technology' },
  { source: 'bitcoinmagazine', label: 'Bitcoin Magazine', url: 'https://bitcoinmagazine.com/feed', category: 'bitcoin' },
  { source: 'theblock', label: 'The Block', url: 'https://www.theblock.co/rss.xml', category: 'markets' }
]

function idFor(link: string): string {
  return createHash('sha1').update(link).digest('hex').slice(0, 16)
}

function classify(text: string, feedCategory: string): string {
  const t = text.toLowerCase()
  if (/\b(sec|regulat|lawsuit|court|ban|congress|law)\b/.test(t)) return 'regulation'
  if (/\b(defi|liquidity|yield|dex|lending)\b/.test(t)) return 'defi'
  if (/\bethereum|eth\b/.test(t)) return 'ethereum'
  if (/\bbitcoin|btc\b/.test(t)) return 'bitcoin'
  return feedCategory
}

function stripHtml(s: string | undefined): string {
  if (!s) return ''
  return s
    .replace(/<[^>]*>/g, '')
    .replace(/&[a-z]+;/gi, ' ')
    .replace(/\s+/g, ' ')
    .trim()
    .slice(0, 320)
}

async function loadFeed(feed: Feed): Promise<NewsItem[]> {
  try {
    const parsed = await parser.parseURL(feed.url)
    return (parsed.items ?? []).slice(0, 25).map((it) => {
      const link = it.link ?? ''
      const title = it.title ?? 'Untitled'
      const image =
        (it.enclosure?.url as string | undefined) ??
        ((it as Record<string, unknown>)['media:content'] as { $?: { url?: string } })?.$?.url ??
        null
      return {
        id: idFor(link || title),
        title,
        link,
        source: feed.label,
        category: classify(`${title} ${it.contentSnippet ?? ''}`, feed.category),
        summary: stripHtml(it.contentSnippet ?? it.content ?? ''),
        publishedAt: it.isoDate ? new Date(it.isoDate).getTime() : Date.now(),
        imageUrl: image
      } satisfies NewsItem
    })
  } catch (err) {
    log.warn(`news: failed to load ${feed.source}:`, (err as Error).message)
    return []
  }
}

export async function getNews(category: string, refresh: boolean): Promise<NewsItem[]> {
  const key = 'news:all'
  if (refresh) cache.invalidate(key)
  const all = await cache.wrap(key, 10 * 60_000, async () => {
    const results = await Promise.all(FEEDS.map(loadFeed))
    const merged = results.flat()
    const seen = new Set<string>()
    const deduped = merged.filter((n) => (seen.has(n.id) ? false : (seen.add(n.id), true)))
    deduped.sort((a, b) => b.publishedAt - a.publishedAt)
    return deduped.slice(0, 120)
  })
  if (!category || category === 'all') return all
  return all.filter((n) => n.category === category)
}
