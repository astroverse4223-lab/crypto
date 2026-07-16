import { getDb } from '../index'
import type { NewsBookmark, NewsItem } from '@shared/types'

interface BmRow {
  id: string
  title: string
  link: string
  source: string
  category: string
  summary: string
  published_at: number
  image_url: string | null
  bookmarked_at: number
}

const toBm = (r: BmRow): NewsBookmark => ({
  id: r.id,
  title: r.title,
  link: r.link,
  source: r.source,
  category: r.category,
  summary: r.summary,
  publishedAt: r.published_at,
  imageUrl: r.image_url,
  bookmarkedAt: r.bookmarked_at
})

export const newsRepo = {
  listBookmarks(): NewsBookmark[] {
    return (getDb().prepare('SELECT * FROM news_bookmarks ORDER BY bookmarked_at DESC').all() as BmRow[]).map(toBm)
  },
  addBookmark(item: NewsItem): void {
    getDb()
      .prepare(
        `INSERT INTO news_bookmarks (id, title, link, source, category, summary, published_at, image_url, bookmarked_at)
         VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?)
         ON CONFLICT(id) DO NOTHING`
      )
      .run(
        item.id,
        item.title,
        item.link,
        item.source,
        item.category,
        item.summary,
        item.publishedAt,
        item.imageUrl,
        Date.now()
      )
  },
  removeBookmark(id: string): void {
    getDb().prepare('DELETE FROM news_bookmarks WHERE id = ?').run(id)
  },
  isBookmarked(id: string): boolean {
    return !!getDb().prepare('SELECT 1 FROM news_bookmarks WHERE id = ?').get(id)
  }
}
