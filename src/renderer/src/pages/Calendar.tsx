import { useEffect, useState } from 'react'
import { Plus, Trash2, Bell, CalendarDays } from 'lucide-react'
import { clsx } from 'clsx'
import { api } from '../lib/api'
import { PageHeader } from '../components/PageHeader'
import { Card, EmptyState, Modal, Toggle } from '../components/ui'
import { formatDate } from '../lib/format'
import type { CalendarEvent } from '@shared/types'

const CATEGORIES = ['upgrade', 'governance', 'conference', 'unlock', 'listing', 'general']

const CATEGORY_COLOR: Record<string, string> = {
  upgrade: '#3b82f6',
  governance: '#8b5cf6',
  conference: '#10b981',
  unlock: '#f59e0b',
  listing: '#06b6d4',
  general: '#94a3b8'
}

export default function CalendarPage(): JSX.Element {
  const [events, setEvents] = useState<CalendarEvent[]>([])
  const [open, setOpen] = useState(false)

  const load = async (): Promise<void> => setEvents(await api.calendar.list())
  useEffect(() => {
    void load()
  }, [])

  const now = Date.now()
  const upcoming = events.filter((e) => e.date >= now - 86400000)
  const past = events.filter((e) => e.date < now - 86400000)

  return (
    <div>
      <PageHeader
        title="Calendar"
        subtitle="Track network upgrades, governance votes, unlocks and events"
        actions={
          <button className="btn-primary" onClick={() => setOpen(true)}>
            <Plus size={16} /> Add event
          </button>
        }
      />

      {events.length ? (
        <div className="space-y-6">
          <EventList title="Upcoming" events={upcoming} onDelete={async (id) => { await api.calendar.remove(id); void load() }} />
          {past.length > 0 && (
            <EventList title="Past" events={past.reverse()} muted onDelete={async (id) => { await api.calendar.remove(id); void load() }} />
          )}
        </div>
      ) : (
        <EmptyState
          title="No events yet"
          message="Add upcoming network upgrades, token unlocks, conferences or governance votes to keep track."
          icon={<CalendarDays size={28} />}
          action={
            <button className="btn-primary" onClick={() => setOpen(true)}>
              <Plus size={16} /> Add event
            </button>
          }
        />
      )}

      <AddEventModal open={open} onClose={() => setOpen(false)} onAdded={() => { setOpen(false); void load() }} />
    </div>
  )
}

function EventList({
  title,
  events,
  muted,
  onDelete
}: {
  title: string
  events: CalendarEvent[]
  muted?: boolean
  onDelete: (id: number) => void
}): JSX.Element {
  if (!events.length) return <></>
  return (
    <div>
      <h2 className="mb-2 text-sm font-semibold text-muted">{title}</h2>
      <div className="space-y-2">
        {events.map((e) => {
          const d = new Date(e.date)
          return (
            <Card key={e.id} className={clsx('flex items-center gap-4', muted && 'opacity-60')}>
              <div className="flex h-14 w-14 shrink-0 flex-col items-center justify-center rounded-xl bg-surface-2">
                <span className="text-xs uppercase text-muted">{d.toLocaleString(undefined, { month: 'short' })}</span>
                <span className="text-lg font-semibold tabular-nums text-text">{d.getDate()}</span>
              </div>
              <div className="min-w-0 flex-1">
                <div className="flex items-center gap-2">
                  <span className="h-2.5 w-2.5 rounded-full" style={{ background: CATEGORY_COLOR[e.category] ?? '#94a3b8' }} />
                  <span className="truncate text-sm font-medium text-text">{e.title}</span>
                  {e.reminder && <Bell size={13} className="text-accent" />}
                </div>
                {e.description && <p className="line-clamp-1 text-xs text-muted">{e.description}</p>}
                <p className="text-xs text-muted">{formatDate(e.date, true)}</p>
              </div>
              <button className="btn-ghost h-8 w-8 !p-0 text-down" onClick={() => onDelete(e.id)}>
                <Trash2 size={15} />
              </button>
            </Card>
          )
        })}
      </div>
    </div>
  )
}

function AddEventModal({ open, onClose, onAdded }: { open: boolean; onClose: () => void; onAdded: () => void }): JSX.Element {
  const [title, setTitle] = useState('')
  const [date, setDate] = useState(new Date().toISOString().slice(0, 10))
  const [category, setCategory] = useState('general')
  const [description, setDescription] = useState('')
  const [reminder, setReminder] = useState(false)

  const submit = async (): Promise<void> => {
    if (!title.trim()) return
    await api.calendar.create({
      title: title.trim(),
      description: description || null,
      category,
      date: new Date(date).getTime(),
      coinId: null,
      reminder
    })
    setTitle('')
    setDescription('')
    onAdded()
  }

  return (
    <Modal open={open} onClose={onClose} title="Add event">
      <div className="space-y-3">
        <div>
          <label className="mb-1 block text-xs text-muted">Title</label>
          <input value={title} onChange={(e) => setTitle(e.target.value)} placeholder="e.g. Ethereum Pectra upgrade" className="input" autoFocus />
        </div>
        <div className="grid grid-cols-2 gap-3">
          <div>
            <label className="mb-1 block text-xs text-muted">Date</label>
            <input type="date" value={date} onChange={(e) => setDate(e.target.value)} className="input" />
          </div>
          <div>
            <label className="mb-1 block text-xs text-muted">Category</label>
            <select value={category} onChange={(e) => setCategory(e.target.value)} className="input capitalize">
              {CATEGORIES.map((c) => (
                <option key={c} value={c}>
                  {c}
                </option>
              ))}
            </select>
          </div>
        </div>
        <div>
          <label className="mb-1 block text-xs text-muted">Description</label>
          <textarea value={description} onChange={(e) => setDescription(e.target.value)} rows={2} className="input resize-none" />
        </div>
        <label className="flex items-center justify-between rounded-xl border border-border bg-surface-2 px-3 py-2">
          <span className="text-sm text-text">Mark as reminder</span>
          <Toggle checked={reminder} onChange={setReminder} />
        </label>
        <button className="btn-primary w-full" onClick={submit} disabled={!title.trim()}>
          Add event
        </button>
      </div>
    </Modal>
  )
}
