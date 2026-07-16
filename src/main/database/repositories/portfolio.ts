import { getDb } from '../index'
import type { Portfolio, PortfolioSnapshot, Transaction, TransactionType } from '@shared/types'

interface PortfolioRow {
  id: number
  name: string
  base_currency: string
  created_at: number
  updated_at: number
}

interface TxRow {
  id: number
  portfolio_id: number
  coin_id: string
  symbol: string
  type: string
  quantity: number
  price_per_coin: number
  fee: number
  timestamp: number
  notes: string | null
  tags: string | null
}

const toPortfolio = (r: PortfolioRow): Portfolio => ({
  id: r.id,
  name: r.name,
  baseCurrency: r.base_currency,
  createdAt: r.created_at,
  updatedAt: r.updated_at
})

const toTx = (r: TxRow): Transaction => ({
  id: r.id,
  portfolioId: r.portfolio_id,
  coinId: r.coin_id,
  symbol: r.symbol,
  type: r.type as TransactionType,
  quantity: r.quantity,
  pricePerCoin: r.price_per_coin,
  fee: r.fee,
  timestamp: r.timestamp,
  notes: r.notes,
  tags: r.tags
})

export const portfolioRepo = {
  list(): Portfolio[] {
    return (getDb().prepare('SELECT * FROM portfolios ORDER BY created_at ASC').all() as PortfolioRow[]).map(
      toPortfolio
    )
  },

  get(id: number): Portfolio | null {
    const r = getDb().prepare('SELECT * FROM portfolios WHERE id = ?').get(id) as PortfolioRow | undefined
    return r ? toPortfolio(r) : null
  },

  create(name: string, baseCurrency: string): Portfolio {
    const now = Date.now()
    const info = getDb()
      .prepare('INSERT INTO portfolios (name, base_currency, created_at, updated_at) VALUES (?, ?, ?, ?)')
      .run(name.trim() || 'Untitled', baseCurrency, now, now)
    return portfolioRepo.get(Number(info.lastInsertRowid))!
  },

  update(id: number, patch: Partial<Pick<Portfolio, 'name' | 'baseCurrency'>>): Portfolio {
    const current = portfolioRepo.get(id)
    if (!current) throw new Error('Portfolio not found')
    getDb()
      .prepare('UPDATE portfolios SET name = ?, base_currency = ?, updated_at = ? WHERE id = ?')
      .run(patch.name ?? current.name, patch.baseCurrency ?? current.baseCurrency, Date.now(), id)
    return portfolioRepo.get(id)!
  },

  remove(id: number): void {
    getDb().prepare('DELETE FROM portfolios WHERE id = ?').run(id)
  },

  listTransactions(portfolioId: number): Transaction[] {
    return (
      getDb()
        .prepare('SELECT * FROM transactions WHERE portfolio_id = ? ORDER BY timestamp DESC')
        .all(portfolioId) as TxRow[]
    ).map(toTx)
  },

  addTransaction(tx: Omit<Transaction, 'id'>): Transaction {
    const info = getDb()
      .prepare(
        `INSERT INTO transactions
          (portfolio_id, coin_id, symbol, type, quantity, price_per_coin, fee, timestamp, notes, tags)
         VALUES (@portfolioId, @coinId, @symbol, @type, @quantity, @pricePerCoin, @fee, @timestamp, @notes, @tags)`
      )
      .run({
        portfolioId: tx.portfolioId,
        coinId: tx.coinId,
        symbol: tx.symbol.toUpperCase(),
        type: tx.type,
        quantity: tx.quantity,
        pricePerCoin: tx.pricePerCoin,
        fee: tx.fee ?? 0,
        timestamp: tx.timestamp,
        notes: tx.notes ?? null,
        tags: tx.tags ?? null
      })
    getDb().prepare('UPDATE portfolios SET updated_at = ? WHERE id = ?').run(Date.now(), tx.portfolioId)
    return toTx(getDb().prepare('SELECT * FROM transactions WHERE id = ?').get(Number(info.lastInsertRowid)) as TxRow)
  },

  updateTransaction(id: number, patch: Partial<Transaction>): Transaction {
    const row = getDb().prepare('SELECT * FROM transactions WHERE id = ?').get(id) as TxRow | undefined
    if (!row) throw new Error('Transaction not found')
    const cur = toTx(row)
    getDb()
      .prepare(
        `UPDATE transactions SET coin_id=?, symbol=?, type=?, quantity=?, price_per_coin=?, fee=?, timestamp=?, notes=?, tags=? WHERE id=?`
      )
      .run(
        patch.coinId ?? cur.coinId,
        (patch.symbol ?? cur.symbol).toUpperCase(),
        patch.type ?? cur.type,
        patch.quantity ?? cur.quantity,
        patch.pricePerCoin ?? cur.pricePerCoin,
        patch.fee ?? cur.fee,
        patch.timestamp ?? cur.timestamp,
        patch.notes ?? cur.notes,
        patch.tags ?? cur.tags,
        id
      )
    return toTx(getDb().prepare('SELECT * FROM transactions WHERE id = ?').get(id) as TxRow)
  },

  removeTransaction(id: number): void {
    getDb().prepare('DELETE FROM transactions WHERE id = ?').run(id)
  },

  /** Distinct coin ids held across all portfolios (for price hydration). */
  allCoinIds(): string[] {
    return (getDb().prepare('SELECT DISTINCT coin_id FROM transactions').all() as { coin_id: string }[]).map(
      (r) => r.coin_id
    )
  },

  listSnapshots(portfolioId: number): PortfolioSnapshot[] {
    return getDb()
      .prepare('SELECT id, portfolio_id as portfolioId, timestamp, total_value as totalValue, total_cost as totalCost FROM portfolio_snapshots WHERE portfolio_id = ? ORDER BY timestamp ASC')
      .all(portfolioId) as PortfolioSnapshot[]
  },

  addSnapshot(portfolioId: number, totalValue: number, totalCost: number): PortfolioSnapshot {
    const now = Date.now()
    const info = getDb()
      .prepare('INSERT INTO portfolio_snapshots (portfolio_id, timestamp, total_value, total_cost) VALUES (?, ?, ?, ?)')
      .run(portfolioId, now, totalValue, totalCost)
    return {
      id: Number(info.lastInsertRowid),
      portfolioId,
      timestamp: now,
      totalValue,
      totalCost
    }
  }
}
