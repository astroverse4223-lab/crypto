import { getDb } from '../index'
import type { Alert, AlertKind } from '@shared/types'

interface AlertRow {
  id: number
  coin_id: string | null
  symbol: string | null
  kind: string
  threshold: number
  vs_currency: string
  enabled: number
  repeat: number
  note: string | null
  last_triggered: number | null
  created_at: number
}

const toAlert = (r: AlertRow): Alert => ({
  id: r.id,
  coinId: r.coin_id,
  symbol: r.symbol,
  kind: r.kind as AlertKind,
  threshold: r.threshold,
  vsCurrency: r.vs_currency,
  enabled: !!r.enabled,
  repeat: !!r.repeat,
  note: r.note,
  lastTriggered: r.last_triggered,
  createdAt: r.created_at
})

export const alertsRepo = {
  list(): Alert[] {
    return (getDb().prepare('SELECT * FROM alerts ORDER BY created_at DESC').all() as AlertRow[]).map(toAlert)
  },
  listEnabled(): Alert[] {
    return (getDb().prepare('SELECT * FROM alerts WHERE enabled = 1').all() as AlertRow[]).map(toAlert)
  },
  create(input: Omit<Alert, 'id' | 'createdAt' | 'lastTriggered'>): Alert {
    const info = getDb()
      .prepare(
        `INSERT INTO alerts (coin_id, symbol, kind, threshold, vs_currency, enabled, repeat, note, created_at)
         VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?)`
      )
      .run(
        input.coinId,
        input.symbol,
        input.kind,
        input.threshold,
        input.vsCurrency,
        input.enabled ? 1 : 0,
        input.repeat ? 1 : 0,
        input.note ?? null,
        Date.now()
      )
    return toAlert(getDb().prepare('SELECT * FROM alerts WHERE id = ?').get(Number(info.lastInsertRowid)) as AlertRow)
  },
  update(id: number, patch: Partial<Alert>): Alert {
    const cur = getDb().prepare('SELECT * FROM alerts WHERE id = ?').get(id) as AlertRow | undefined
    if (!cur) throw new Error('Alert not found')
    getDb()
      .prepare(
        `UPDATE alerts SET coin_id=?, symbol=?, kind=?, threshold=?, vs_currency=?, enabled=?, repeat=?, note=?, last_triggered=? WHERE id=?`
      )
      .run(
        patch.coinId ?? cur.coin_id,
        patch.symbol ?? cur.symbol,
        patch.kind ?? cur.kind,
        patch.threshold ?? cur.threshold,
        patch.vsCurrency ?? cur.vs_currency,
        patch.enabled === undefined ? cur.enabled : patch.enabled ? 1 : 0,
        patch.repeat === undefined ? cur.repeat : patch.repeat ? 1 : 0,
        patch.note ?? cur.note,
        patch.lastTriggered ?? cur.last_triggered,
        id
      )
    return toAlert(getDb().prepare('SELECT * FROM alerts WHERE id = ?').get(id) as AlertRow)
  },
  markTriggered(id: number, when: number): void {
    getDb().prepare('UPDATE alerts SET last_triggered = ? WHERE id = ?').run(when, id)
  },
  disable(id: number): void {
    getDb().prepare('UPDATE alerts SET enabled = 0 WHERE id = ?').run(id)
  },
  remove(id: number): void {
    getDb().prepare('DELETE FROM alerts WHERE id = ?').run(id)
  },
  coinIds(): string[] {
    return (
      getDb().prepare('SELECT DISTINCT coin_id FROM alerts WHERE coin_id IS NOT NULL AND enabled = 1').all() as {
        coin_id: string
      }[]
    ).map((r) => r.coin_id)
  }
}
