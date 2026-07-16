import { getDb } from '../index'
import type { CalendarEvent } from '@shared/types'

interface EventRow {
  id: number
  title: string
  description: string | null
  category: string
  date: number
  coin_id: string | null
  reminder: number
  created_at: number
}

const toEvent = (r: EventRow): CalendarEvent => ({
  id: r.id,
  title: r.title,
  description: r.description,
  category: r.category,
  date: r.date,
  coinId: r.coin_id,
  reminder: !!r.reminder,
  createdAt: r.created_at
})

export const calendarRepo = {
  list(): CalendarEvent[] {
    return (getDb().prepare('SELECT * FROM calendar_events ORDER BY date ASC').all() as EventRow[]).map(toEvent)
  },
  create(input: Omit<CalendarEvent, 'id' | 'createdAt'>): CalendarEvent {
    const info = getDb()
      .prepare(
        'INSERT INTO calendar_events (title, description, category, date, coin_id, reminder, created_at) VALUES (?, ?, ?, ?, ?, ?, ?)'
      )
      .run(
        input.title.trim() || 'Event',
        input.description ?? null,
        input.category || 'general',
        input.date,
        input.coinId ?? null,
        input.reminder ? 1 : 0,
        Date.now()
      )
    return toEvent(getDb().prepare('SELECT * FROM calendar_events WHERE id = ?').get(Number(info.lastInsertRowid)) as EventRow)
  },
  update(id: number, patch: Partial<CalendarEvent>): CalendarEvent {
    const cur = getDb().prepare('SELECT * FROM calendar_events WHERE id = ?').get(id) as EventRow | undefined
    if (!cur) throw new Error('Event not found')
    getDb()
      .prepare(
        'UPDATE calendar_events SET title=?, description=?, category=?, date=?, coin_id=?, reminder=? WHERE id=?'
      )
      .run(
        patch.title ?? cur.title,
        patch.description ?? cur.description,
        patch.category ?? cur.category,
        patch.date ?? cur.date,
        patch.coinId ?? cur.coin_id,
        patch.reminder === undefined ? cur.reminder : patch.reminder ? 1 : 0,
        id
      )
    return toEvent(getDb().prepare('SELECT * FROM calendar_events WHERE id = ?').get(id) as EventRow)
  },
  remove(id: number): void {
    getDb().prepare('DELETE FROM calendar_events WHERE id = ?').run(id)
  }
}
