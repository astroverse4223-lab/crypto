import { alertsRepo } from '../database/repositories/alerts'
import { marketData } from './marketData'
import { computeAllHoldings } from './portfolioCalc'
import { settingsRepo } from '../database/repositories/settings'
import { log } from '../lib/logger'
import type { Alert, AlertEvent, Coin } from '@shared/types'

const REPEAT_COOLDOWN_MS = 30 * 60_000

type Emit = (event: AlertEvent) => void

function fmt(n: number): string {
  return n.toLocaleString(undefined, { maximumFractionDigits: n < 1 ? 6 : 2 })
}

function evaluate(alert: Alert, coin: Coin | undefined, portfolioValue: number): { hit: boolean; value: number; message: string } {
  const price = coin?.currentPrice ?? 0
  switch (alert.kind) {
    case 'price_above':
      return {
        hit: !!coin && price >= alert.threshold,
        value: price,
        message: `${alert.symbol} is above ${fmt(alert.threshold)} (now ${fmt(price)})`
      }
    case 'price_below':
      return {
        hit: !!coin && price <= alert.threshold,
        value: price,
        message: `${alert.symbol} is below ${fmt(alert.threshold)} (now ${fmt(price)})`
      }
    case 'percent_change': {
      const pct = coin?.priceChangePercentage24h ?? 0
      return {
        hit: !!coin && Math.abs(pct) >= alert.threshold,
        value: pct,
        message: `${alert.symbol} moved ${pct.toFixed(2)}% in 24h (≥ ${alert.threshold}%)`
      }
    }
    case 'volume_spike': {
      const vol = coin?.totalVolume ?? 0
      return {
        hit: !!coin && vol >= alert.threshold,
        value: vol,
        message: `${alert.symbol} 24h volume reached ${fmt(vol)}`
      }
    }
    case 'portfolio_value':
      return {
        hit: portfolioValue >= alert.threshold,
        value: portfolioValue,
        message: `Portfolio value reached ${fmt(portfolioValue)} (target ${fmt(alert.threshold)})`
      }
    default:
      return { hit: false, value: 0, message: '' }
  }
}

export class AlertsEngine {
  private timer: NodeJS.Timeout | null = null

  constructor(private emit: Emit) {}

  start(): void {
    this.stop()
    // Evaluate shortly after start, then on the configured cadence (min 30s).
    const intervalSec = Math.max(30, settingsRepo.get().refreshIntervalSec)
    this.timer = setInterval(() => void this.runOnce(), intervalSec * 1000)
    setTimeout(() => void this.runOnce(), 8000)
  }

  stop(): void {
    if (this.timer) clearInterval(this.timer)
    this.timer = null
  }

  async runOnce(): Promise<void> {
    const alerts = alertsRepo.listEnabled()
    if (!alerts.length) return
    try {
      const vs = settingsRepo.get().baseCurrency
      const coinIds = [...new Set(alerts.map((a) => a.coinId).filter(Boolean) as string[])]
      const coinMap = new Map<string, Coin>()
      if (coinIds.length) {
        const coins = await marketData.getMarkets({ ids: coinIds, vsCurrency: vs, sparkline: false, perPage: 250 })
        for (const c of coins) coinMap.set(c.id, c)
      }

      let portfolioValue = 0
      if (alerts.some((a) => a.kind === 'portfolio_value')) {
        const holdings = await computeAllHoldings(vs)
        portfolioValue = holdings.reduce((s, h) => s + h.currentValue, 0)
      }

      const now = Date.now()
      for (const alert of alerts) {
        const coin = alert.coinId ? coinMap.get(alert.coinId) : undefined
        const { hit, value, message } = evaluate(alert, coin, portfolioValue)
        if (!hit) continue

        if (alert.repeat) {
          if (alert.lastTriggered && now - alert.lastTriggered < REPEAT_COOLDOWN_MS) continue
          alertsRepo.markTriggered(alert.id, now)
        } else {
          alertsRepo.markTriggered(alert.id, now)
          alertsRepo.disable(alert.id)
        }
        this.emit({ alert, value, message, triggeredAt: now })
      }
    } catch (err) {
      log.warn('alerts engine run failed:', (err as Error).message)
    }
  }
}
