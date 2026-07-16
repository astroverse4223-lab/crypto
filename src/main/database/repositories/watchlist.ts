import { getDb } from '../index'
import type { Watchlist, WatchlistItem } from '@shared/types'

interface WlRow {
  id: number
  name: string
  color: string
  sort_order: number
  created_at: number
}
interface WliRow {
  id: number
  watchlist_id: number
  coin_id: string
  symbol: string
  notes: string | null
  tags: string | null
  sort_order: number
}

const toWl = (r: WlRow): Watchlist => ({
  id: r.id,
  name: r.name,
  color: r.color,
  sortOrder: r.sort_order,
  createdAt: r.created_at
})
const toItem = (r: WliRow): WatchlistItem => ({
  id: r.id,
  watchlistId: r.watchlist_id,
  coinId: r.coin_id,
  symbol: r.symbol,
  notes: r.notes,
  tags: r.tags,
  sortOrder: r.sort_order
})

export const watchlistRepo = {
  list(): Watchlist[] {
    return (getDb().prepare('SELECT * FROM watchlists ORDER BY sort_order, created_at').all() as WlRow[]).map(toWl)
  },
  create(name: string, color: string): Watchlist {
    const now = Date.now()
    const max = (getDb().prepare('SELECT COALESCE(MAX(sort_order), -1) AS m FROM watchlists').get() as { m: number }).m
    const info = getDb()
      .prepare('INSERT INTO watchlists (name, color, sort_order, created_at) VALUES (?, ?, ?, ?)')
      .run(name.trim() || 'Watchlist', color, max + 1, now)
    return toWl(getDb().prepare('SELECT * FROM watchlists WHERE id = ?').get(Number(info.lastInsertRowid)) as WlRow)
  },
  update(id: number, patch: Partial<Pick<Watchlist, 'name' | 'color' | 'sortOrder'>>): Watchlist {
    const cur = getDb().prepare('SELECT * FROM watchlists WHERE id = ?').get(id) as WlRow | undefined
    if (!cur) throw new Error('Watchlist not found')
    getDb()
      .prepare('UPDATE watchlists SET name = ?, color = ?, sort_order = ? WHERE id = ?')
      .run(patch.name ?? cur.name, patch.color ?? cur.color, patch.sortOrder ?? cur.sort_order, id)
    return toWl(getDb().prepare('SELECT * FROM watchlists WHERE id = ?').get(id) as WlRow)
  },
  remove(id: number): void {
    getDb().prepare('DELETE FROM watchlists WHERE id = ?').run(id)
  },
  listItems(watchlistId: number): WatchlistItem[] {
    return (
      getDb()
        .prepare('SELECT * FROM watchlist_items WHERE watchlist_id = ? ORDER BY sort_order, id')
        .all(watchlistId) as WliRow[]
    ).map(toItem)
  },
  addItem(watchlistId: number, coinId: string, symbol: string): WatchlistItem {
    const max = (
      getDb()
        .prepare('SELECT COALESCE(MAX(sort_order), -1) AS m FROM watchlist_items WHERE watchlist_id = ?')
        .get(watchlistId) as { m: number }
    ).m
    const info = getDb()
      .prepare(
        'INSERT INTO watchlist_items (watchlist_id, coin_id, symbol, sort_order) VALUES (?, ?, ?, ?) ON CONFLICT(watchlist_id, coin_id) DO NOTHING'
      )
      .run(watchlistId, coinId, symbol.toUpperCase(), max + 1)
    const rowId = info.changes ? Number(info.lastInsertRowid) : undefined
    const row = rowId
      ? getDb().prepare('SELECT * FROM watchlist_items WHERE id = ?').get(rowId)
      : getDb().prepare('SELECT * FROM watchlist_items WHERE watchlist_id = ? AND coin_id = ?').get(watchlistId, coinId)
    return toItem(row as WliRow)
  },
  updateItem(id: number, patch: Partial<Pick<WatchlistItem, 'notes' | 'tags' | 'sortOrder'>>): WatchlistItem {
    const cur = getDb().prepare('SELECT * FROM watchlist_items WHERE id = ?').get(id) as WliRow | undefined
    if (!cur) throw new Error('Item not found')
    getDb()
      .prepare('UPDATE watchlist_items SET notes = ?, tags = ?, sort_order = ? WHERE id = ?')
      .run(patch.notes ?? cur.notes, patch.tags ?? cur.tags, patch.sortOrder ?? cur.sort_order, id)
    return toItem(getDb().prepare('SELECT * FROM watchlist_items WHERE id = ?').get(id) as WliRow)
  },
  removeItem(id: number): void {
    getDb().prepare('DELETE FROM watchlist_items WHERE id = ?').run(id)
  },
  allCoinIds(): string[] {
    return (getDb().prepare('SELECT DISTINCT coin_id FROM watchlist_items').all() as { coin_id: string }[]).map(
      (r) => r.coin_id
    )
  }
}
