import { portfolioRepo } from '../database/repositories/portfolio'
import { marketData } from './marketData'
import type { Coin, HoldingSummary, PortfolioSummary, Transaction } from '@shared/types'

interface Lot {
  quantity: number
  costBasis: number // remaining cost basis for current holdings
  realized: number
}

/** Weighted-average-cost accounting over a coin's transaction history. */
function reduceLots(txs: Transaction[]): Lot {
  const ordered = [...txs].sort((a, b) => a.timestamp - b.timestamp)
  let quantity = 0
  let costBasis = 0
  let realized = 0

  for (const tx of ordered) {
    if (tx.type === 'buy' || tx.type === 'transfer_in') {
      quantity += tx.quantity
      costBasis += tx.quantity * tx.pricePerCoin + tx.fee
    } else {
      // sell / transfer_out
      const avgCost = quantity > 0 ? costBasis / quantity : 0
      const sellQty = Math.min(tx.quantity, quantity)
      realized += sellQty * (tx.pricePerCoin - avgCost) - tx.fee
      quantity -= sellQty
      costBasis -= sellQty * avgCost
      if (quantity <= 1e-12) {
        quantity = 0
        costBasis = 0
      }
    }
  }
  return { quantity, costBasis, realized }
}

async function fetchMarketMap(ids: string[], vsCurrency: string): Promise<Map<string, Coin>> {
  const map = new Map<string, Coin>()
  if (!ids.length) return map
  try {
    const coins = await marketData.getMarkets({
      ids,
      vsCurrency,
      perPage: Math.min(ids.length, 250),
      sparkline: false
    })
    for (const c of coins) map.set(c.id, c)
  } catch {
    /* leave map partial; UI handles missing prices */
  }
  return map
}

export async function computeSummary(portfolioId: number, vsCurrency: string): Promise<PortfolioSummary> {
  const txs = portfolioRepo.listTransactions(portfolioId)
  const byCoin = new Map<string, Transaction[]>()
  for (const tx of txs) {
    if (!byCoin.has(tx.coinId)) byCoin.set(tx.coinId, [])
    byCoin.get(tx.coinId)!.push(tx)
  }

  const ids = [...byCoin.keys()]
  const marketMap = await fetchMarketMap(ids, vsCurrency)

  const holdings: HoldingSummary[] = []
  let totalValue = 0
  let totalCost = 0
  let totalRealized = 0
  let value24hAgo = 0

  for (const [coinId, coinTxs] of byCoin) {
    const lot = reduceLots(coinTxs)
    totalRealized += lot.realized
    const market = marketMap.get(coinId)
    const currentPrice = market?.currentPrice ?? 0
    const currentValue = lot.quantity * currentPrice
    const avgCost = lot.quantity > 0 ? lot.costBasis / lot.quantity : 0
    const unrealizedPnl = currentValue - lot.costBasis
    const change24hPct = market?.priceChangePercentage24h ?? 0
    const priorPrice = currentPrice / (1 + change24hPct / 100 || 1)

    if (lot.quantity > 0) {
      totalValue += currentValue
      totalCost += lot.costBasis
      value24hAgo += lot.quantity * priorPrice
      holdings.push({
        coinId,
        symbol: market?.symbol ?? coinTxs[0]?.symbol ?? coinId.toUpperCase(),
        name: market?.name ?? coinId,
        image: market?.image ?? '',
        quantity: lot.quantity,
        avgCost,
        costBasis: lot.costBasis,
        currentPrice,
        currentValue,
        unrealizedPnl,
        unrealizedPnlPct: lot.costBasis > 0 ? (unrealizedPnl / lot.costBasis) * 100 : 0,
        realizedPnl: lot.realized,
        allocationPct: 0
      })
    } else if (Math.abs(lot.realized) > 1e-9) {
      // fully closed position — still show realized P&L
      holdings.push({
        coinId,
        symbol: market?.symbol ?? coinTxs[0]?.symbol ?? coinId.toUpperCase(),
        name: market?.name ?? coinId,
        image: market?.image ?? '',
        quantity: 0,
        avgCost: 0,
        costBasis: 0,
        currentPrice,
        currentValue: 0,
        unrealizedPnl: 0,
        unrealizedPnlPct: 0,
        realizedPnl: lot.realized,
        allocationPct: 0
      })
    }
  }

  for (const h of holdings) h.allocationPct = totalValue > 0 ? (h.currentValue / totalValue) * 100 : 0
  holdings.sort((a, b) => b.currentValue - a.currentValue)

  const totalUnrealizedPnl = totalValue - totalCost
  const change24h = totalValue - value24hAgo

  return {
    portfolioId,
    baseCurrency: vsCurrency,
    totalValue,
    totalCost,
    totalUnrealizedPnl,
    totalUnrealizedPnlPct: totalCost > 0 ? (totalUnrealizedPnl / totalCost) * 100 : 0,
    totalRealizedPnl: totalRealized,
    change24h,
    change24hPct: value24hAgo > 0 ? (change24h / value24hAgo) * 100 : 0,
    holdings
  }
}

/** Aggregate holdings across every portfolio (used by the personal dashboard). */
export async function computeAllHoldings(vsCurrency: string): Promise<HoldingSummary[]> {
  const portfolios = portfolioRepo.list()
  const summaries = await Promise.all(portfolios.map((p) => computeSummary(p.id, vsCurrency)))
  const merged = new Map<string, HoldingSummary>()
  for (const s of summaries) {
    for (const h of s.holdings) {
      const existing = merged.get(h.coinId)
      if (!existing) {
        merged.set(h.coinId, { ...h })
      } else {
        existing.quantity += h.quantity
        existing.costBasis += h.costBasis
        existing.currentValue += h.currentValue
        existing.unrealizedPnl += h.unrealizedPnl
        existing.realizedPnl += h.realizedPnl
        existing.avgCost = existing.quantity > 0 ? existing.costBasis / existing.quantity : 0
        existing.unrealizedPnlPct = existing.costBasis > 0 ? (existing.unrealizedPnl / existing.costBasis) * 100 : 0
      }
    }
  }
  const list = [...merged.values()]
  const total = list.reduce((s, h) => s + h.currentValue, 0)
  for (const h of list) h.allocationPct = total > 0 ? (h.currentValue / total) * 100 : 0
  list.sort((a, b) => b.currentValue - a.currentValue)
  return list
}

export function exportCsv(portfolioId: number): string {
  const txs = portfolioRepo.listTransactions(portfolioId)
  const header = ['Date', 'Type', 'Coin', 'Symbol', 'Quantity', 'PricePerCoin', 'Fee', 'Total', 'Notes', 'Tags']
  const rows = txs
    .slice()
    .sort((a, b) => a.timestamp - b.timestamp)
    .map((t) => {
      const total = t.quantity * t.pricePerCoin + (t.type.startsWith('buy') ? t.fee : -t.fee)
      return [
        new Date(t.timestamp).toISOString(),
        t.type,
        t.coinId,
        t.symbol,
        t.quantity,
        t.pricePerCoin,
        t.fee,
        total.toFixed(2),
        (t.notes ?? '').replace(/"/g, '""'),
        (t.tags ?? '').replace(/"/g, '""')
      ]
        .map((v) => (typeof v === 'string' && (v.includes(',') || v.includes('"')) ? `"${v}"` : v))
        .join(',')
    })
  return [header.join(','), ...rows].join('\n')
}
