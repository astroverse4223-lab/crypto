import { useEffect, useMemo, useState } from 'react'
import { RefreshCw, Bookmark, BookmarkCheck, ExternalLink } from 'lucide-react'
import { clsx } from 'clsx'
import { api } from '../lib/api'
import { useAsync } from '../lib/hooks'
import { PageHeader } from '../components/PageHeader'
import { Card, Segmented, Skeleton, EmptyState } from '../components/ui'
import { timeAgo } from '../lib/format'
import { NEWS_CATEGORIES } from '@shared/constants'
import type { NewsItem } from '@shared/types'

export default function News(): JSX.Element {
  const [category, setCategory] = useState<string>('all')
  const [tab, setTab] = useState<'feed' | 'saved'>('feed')
  const [bookmarks, setBookmarks] = useState<Set<string>>(new Set())

  const feed = useAsync(() => api.news.get(category, false), [category], { pollMs: 5 * 60_000 })
  const saved = useAsync(() => api.news.listBookmarks(), [tab === 'saved'])

  useEffect(() => {
    void api.news.listBookmarks().then((b) => setBookmarks(new Set(b.map((x) => x.id))))
  }, [])

  const toggleBookmark = async (item: NewsItem): Promise<void> => {
    if (bookmarks.has(item.id)) {
      await api.news.removeBookmark(item.id)
      setBookmarks((s) => {
        const n = new Set(s)
        n.delete(item.id)
        return n
      })
    } else {
      await api.news.addBookmark(item)
      setBookmarks((s) => new Set(s).add(item.id))
    }
    saved.refetch()
  }

  const items = tab === 'feed' ? feed.data ?? [] : saved.data ?? []
  const loading = tab === 'feed' ? feed.loading : saved.loading

  return (
    <div>
      <PageHeader
        title="News &amp; Research"
        subtitle="Aggregated from public crypto news feeds"
        actions={
          <>
            <Segmented
              options={[
                { value: 'feed', label: 'Feed' },
                { value: 'saved', label: `Saved (${bookmarks.size})` }
              ]}
              value={tab}
              onChange={(v) => setTab(v as 'feed' | 'saved')}
            />
            <button className="btn-outline" onClick={() => feed.refetch()}>
              <RefreshCw size={16} className={clsx(feed.loading && 'animate-spin')} /> Refresh
            </button>
          </>
        }
      />

      {tab === 'feed' && (
        <div className="mb-4 flex flex-wrap gap-1.5">
          {NEWS_CATEGORIES.map((c) => (
            <button
              key={c}
              onClick={() => setCategory(c)}
              className={clsx('chip capitalize transition-colors', category === c ? 'border-accent bg-accent text-accent-fg' : 'hover:text-text')}
            >
              {c}
            </button>
          ))}
        </div>
      )}

      {loading && !items.length ? (
        <div className="grid grid-cols-1 gap-3 md:grid-cols-2 xl:grid-cols-3">
          {Array.from({ length: 6 }).map((_, i) => (
            <Skeleton key={i} className="h-40 w-full" />
          ))}
        </div>
      ) : items.length ? (
        <div className="grid grid-cols-1 gap-3 md:grid-cols-2 xl:grid-cols-3">
          {items.map((n) => (
            <Card key={n.id} className="flex flex-col !p-0 overflow-hidden">
              {n.imageUrl && (
                <img src={n.imageUrl} alt="" className="h-36 w-full object-cover" loading="lazy" onError={(e) => (e.currentTarget.style.display = 'none')} />
              )}
              <div className="flex flex-1 flex-col p-4">
                <div className="mb-1 flex items-center gap-2 text-xs text-muted">
                  <span className="chip capitalize">{n.category}</span>
                  <span>{n.source}</span>
                  <span>·</span>
                  <span>{timeAgo(n.publishedAt)}</span>
                </div>
                <h3 className="mb-1.5 line-clamp-2 text-sm font-semibold text-text">{n.title}</h3>
                <p className="line-clamp-3 flex-1 text-xs text-muted">{n.summary}</p>
                <div className="mt-3 flex items-center justify-between">
                  <button className="btn-ghost !px-2 text-xs" onClick={() => api.app.openExternal(n.link)}>
                    Read <ExternalLink size={13} />
                  </button>
                  <button className="btn-ghost h-8 w-8 !p-0" onClick={() => toggleBookmark(n)}>
                    {bookmarks.has(n.id) ? <BookmarkCheck size={16} className="text-accent" /> : <Bookmark size={16} />}
                  </button>
                </div>
              </div>
            </Card>
          ))}
        </div>
      ) : (
        <EmptyState
          title={tab === 'saved' ? 'No bookmarks yet' : 'No news available'}
          message={tab === 'saved' ? 'Bookmark articles to read them later.' : 'Check your connection and refresh.'}
        />
      )}
    </div>
  )
}
