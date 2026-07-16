import { cache } from './cache'
import { coingeckoQueue, fetchJson } from './http'
import { settingsRepo } from '../database/repositories/settings'
import type {
  Coin,
  CoinCategory,
  CoinChart,
  CoinDetail,
  GlobalMarketData,
  MarketQuery,
  SearchResult,
  TrendingCoin
} from '@shared/types'

const BASE = 'https://api.coingecko.com/api/v3'

function apiKeyHeader(): Record<string, string> {
  const key = settingsRepo.get().coingeckoApiKey?.trim()
  return key ? { 'x-cg-demo-api-key': key } : {}
}

function request<T>(path: string): Promise<T> {
  return coingeckoQueue.run(() => fetchJson<T>(`${BASE}${path}`, { headers: apiKeyHeader() }))
}

/* ------------------------------- mappers ------------------------------- */

interface RawMarketCoin {
  id: string
  symbol: string
  name: string
  image: string
  current_price: number
  market_cap: number
  market_cap_rank: number | null
  fully_diluted_valuation: number | null
  total_volume: number
  high_24h: number | null
  low_24h: number | null
  price_change_24h: number | null
  price_change_percentage_24h: number | null
  price_change_percentage_7d_in_currency?: number | null
  price_change_percentage_30d_in_currency?: number | null
  circulating_supply: number | null
  total_supply: number | null
  max_supply: number | null
  ath: number | null
  ath_change_percentage: number | null
  atl: number | null
  last_updated: string | null
  sparkline_in_7d?: { price: number[] }
}

function mapCoin(r: RawMarketCoin): Coin {
  return {
    id: r.id,
    symbol: r.symbol?.toUpperCase() ?? '',
    name: r.name,
    image: r.image,
    currentPrice: r.current_price,
    marketCap: r.market_cap,
    marketCapRank: r.market_cap_rank,
    fullyDilutedValuation: r.fully_diluted_valuation,
    totalVolume: r.total_volume,
    high24h: r.high_24h,
    low24h: r.low_24h,
    priceChange24h: r.price_change_24h,
    priceChangePercentage24h: r.price_change_percentage_24h,
    priceChangePercentage7d: r.price_change_percentage_7d_in_currency ?? null,
    priceChangePercentage30d: r.price_change_percentage_30d_in_currency ?? null,
    circulatingSupply: r.circulating_supply,
    totalSupply: r.total_supply,
    maxSupply: r.max_supply,
    ath: r.ath,
    athChangePercentage: r.ath_change_percentage,
    atl: r.atl,
    lastUpdated: r.last_updated,
    sparkline7d: r.sparkline_in_7d?.price ?? null
  }
}

/* ------------------------------ endpoints ------------------------------ */

export const marketData = {
  async getMarkets(query: MarketQuery): Promise<Coin[]> {
    const vs = query.vsCurrency ?? 'usd'
    const perPage = Math.min(query.perPage ?? 100, 250)
    const page = query.page ?? 1
    const order = query.order ?? 'market_cap_desc'
    const sparkline = query.sparkline ?? true
    const params = new URLSearchParams({
      vs_currency: vs,
      order,
      per_page: String(perPage),
      page: String(page),
      sparkline: String(sparkline),
      price_change_percentage: '24h,7d,30d'
    })
    if (query.category) params.set('category', query.category)
    if (query.ids?.length) params.set('ids', query.ids.join(','))
    const key = `markets:${params.toString()}`
    return cache.wrap(key, 60_000, async () => {
      const raw = await request<RawMarketCoin[]>(`/coins/markets?${params.toString()}`)
      return raw.map(mapCoin)
    })
  },

  async getSimplePrices(ids: string[], vsCurrency: string): Promise<Record<string, number>> {
    if (!ids.length) return {}
    const key = `simple:${vsCurrency}:${[...ids].sort().join(',')}`
    return cache.wrap(key, 45_000, async () => {
      const params = new URLSearchParams({ ids: ids.join(','), vs_currencies: vsCurrency })
      const raw = await request<Record<string, Record<string, number>>>(`/simple/price?${params.toString()}`)
      const out: Record<string, number> = {}
      for (const [id, v] of Object.entries(raw)) out[id] = v[vsCurrency]
      return out
    })
  },

  async getCoin(id: string): Promise<CoinDetail> {
    const key = `coin:${id}`
    return cache.wrap(key, 120_000, async () => {
      const r = await request<Record<string, unknown>>(
        `/coins/${id}?localization=false&tickers=false&market_data=true&community_data=false&developer_data=false&sparkline=true`
      )
      const md = (r.market_data ?? {}) as Record<string, Record<string, number>>
      const links = (r.links ?? {}) as Record<string, unknown>
      const desc = ((r.description ?? {}) as Record<string, string>).en ?? null
      const vs = 'usd'
      const base: CoinDetail = {
        id: r.id as string,
        symbol: (r.symbol as string)?.toUpperCase() ?? '',
        name: r.name as string,
        image: ((r.image ?? {}) as Record<string, string>).large ?? '',
        currentPrice: md.current_price?.[vs] ?? 0,
        marketCap: md.market_cap?.[vs] ?? 0,
        marketCapRank: (r.market_cap_rank as number) ?? null,
        fullyDilutedValuation: md.fully_diluted_valuation?.[vs] ?? null,
        totalVolume: md.total_volume?.[vs] ?? 0,
        high24h: md.high_24h?.[vs] ?? null,
        low24h: md.low_24h?.[vs] ?? null,
        priceChange24h: (md.price_change_24h as unknown as number) ?? null,
        priceChangePercentage24h: (md.price_change_percentage_24h as unknown as number) ?? null,
        priceChangePercentage7d: (md.price_change_percentage_7d as unknown as number) ?? null,
        priceChangePercentage30d: (md.price_change_percentage_30d as unknown as number) ?? null,
        circulatingSupply: (md.circulating_supply as unknown as number) ?? null,
        totalSupply: (md.total_supply as unknown as number) ?? null,
        maxSupply: (md.max_supply as unknown as number) ?? null,
        ath: md.ath?.[vs] ?? null,
        athChangePercentage: md.ath_change_percentage?.[vs] ?? null,
        atl: md.atl?.[vs] ?? null,
        lastUpdated: (r.last_updated as string) ?? null,
        sparkline7d: null,
        description: desc,
        homepage: ((links.homepage as string[]) ?? [])[0] || null,
        categories: (r.categories as string[]) ?? [],
        genesisDate: (r.genesis_date as string) ?? null,
        hashingAlgorithm: (r.hashing_algorithm as string) ?? null,
        links: {
          twitter: links.twitter_screen_name ? `https://x.com/${links.twitter_screen_name}` : undefined,
          reddit: (links.subreddit_url as string) || undefined,
          github: ((links.repos_url as Record<string, string[]>)?.github ?? [])[0] || undefined
        }
      }
      return base
    })
  },

  async getCoinChart(id: string, days: number, vsCurrency: string): Promise<CoinChart> {
    const key = `chart:${id}:${days}:${vsCurrency}`
    const ttl = days <= 1 ? 120_000 : 300_000
    return cache.wrap(key, ttl, async () => {
      const params = new URLSearchParams({ vs_currency: vsCurrency, days: String(days) })
      const raw = await request<{ prices: [number, number][]; total_volumes: [number, number][] }>(
        `/coins/${id}/market_chart?${params.toString()}`
      )
      const prices = raw.prices.map(([t, v]) => ({ time: Math.floor(t / 1000), value: v }))
      const volumes = raw.total_volumes.map(([t, v]) => ({ time: Math.floor(t / 1000), value: v }))

      let ohlc: CoinChart['ohlc']
      try {
        const rawOhlc = await request<[number, number, number, number, number][]>(
          `/coins/${id}/ohlc?vs_currency=${vsCurrency}&days=${days}`
        )
        ohlc = rawOhlc.map(([t, o, h, l, c]) => ({ time: Math.floor(t / 1000), open: o, high: h, low: l, close: c }))
      } catch {
        ohlc = undefined
      }
      return { prices, volumes, ohlc }
    })
  },

  async getGlobal(): Promise<GlobalMarketData> {
    return cache.wrap('global', 120_000, async () => {
      const r = await request<{ data: Record<string, unknown> }>(`/global`)
      const d = r.data
      const mcap = (d.total_market_cap as Record<string, number>) ?? {}
      const vol = (d.total_volume as Record<string, number>) ?? {}
      const dom = (d.market_cap_percentage as Record<string, number>) ?? {}
      return {
        totalMarketCap: mcap.usd ?? 0,
        totalVolume: vol.usd ?? 0,
        marketCapChangePercentage24h: (d.market_cap_change_percentage_24h_usd as number) ?? 0,
        btcDominance: dom.btc ?? 0,
        ethDominance: dom.eth ?? 0,
        activeCryptocurrencies: (d.active_cryptocurrencies as number) ?? 0,
        markets: (d.markets as number) ?? 0,
        updatedAt: ((d.updated_at as number) ?? Date.now() / 1000) * 1000
      }
    })
  },

  async getTrending(): Promise<TrendingCoin[]> {
    return cache.wrap('trending', 300_000, async () => {
      const r = await request<{ coins: { item: Record<string, unknown> }[] }>(`/search/trending`)
      return r.coins.map(({ item }, i) => ({
        id: item.id as string,
        symbol: (item.symbol as string)?.toUpperCase() ?? '',
        name: item.name as string,
        thumb: (item.thumb as string) ?? (item.small as string) ?? '',
        marketCapRank: (item.market_cap_rank as number) ?? null,
        priceBtc: (item.price_btc as number) ?? null,
        score: (item.score as number) ?? i
      }))
    })
  },

  async getCategories(): Promise<CoinCategory[]> {
    return cache.wrap('categories', 24 * 3600_000, async () => {
      const r = await request<{ category_id: string; name: string }[]>(`/coins/categories/list`)
      return r.map((c) => ({ id: c.category_id, name: c.name }))
    })
  },

  async search(query: string): Promise<SearchResult> {
    if (!query.trim()) return { coins: [] }
    const key = `search:${query.toLowerCase()}`
    return cache.wrap(key, 300_000, async () => {
      const r = await request<{ coins: Record<string, unknown>[] }>(`/search?query=${encodeURIComponent(query)}`)
      return {
        coins: r.coins.slice(0, 25).map((c) => ({
          id: c.id as string,
          symbol: (c.symbol as string)?.toUpperCase() ?? '',
          name: c.name as string,
          thumb: (c.thumb as string) ?? '',
          marketCapRank: (c.market_cap_rank as number) ?? null
        }))
      }
    })
  },

  async getSupportedCurrencies(): Promise<string[]> {
    return cache.wrap('vs_currencies', 24 * 3600_000, () =>
      request<string[]>(`/simple/supported_vs_currencies`)
    )
  }
}
