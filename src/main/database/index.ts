import Database from 'better-sqlite3'
import { existsSync, mkdirSync } from 'fs'
import { dirname } from 'path'
import { MIGRATIONS } from './schema'
import { log } from '../lib/logger'

let db: Database.Database | null = null

export function initDatabase(dbPath: string): Database.Database {
  const dir = dirname(dbPath)
  if (!existsSync(dir)) mkdirSync(dir, { recursive: true })

  db = new Database(dbPath)
  db.pragma('journal_mode = WAL')
  db.pragma('foreign_keys = ON')
  db.pragma('synchronous = NORMAL')

  runMigrations(db)
  seedDefaults(db)
  log.info(`Database ready at ${dbPath}`)
  return db
}

function runMigrations(database: Database.Database): void {
  database.exec(`CREATE TABLE IF NOT EXISTS _migrations (
    version INTEGER PRIMARY KEY,
    name    TEXT NOT NULL,
    applied_at INTEGER NOT NULL
  )`)

  const applied = new Set(
    database.prepare('SELECT version FROM _migrations').all().map((r) => (r as { version: number }).version)
  )

  const insert = database.prepare('INSERT INTO _migrations (version, name, applied_at) VALUES (?, ?, ?)')
  const migrate = database.transaction((migration: (typeof MIGRATIONS)[number]) => {
    database.exec(migration.sql)
    insert.run(migration.version, migration.name, Date.now())
  })

  for (const migration of MIGRATIONS.sort((a, b) => a.version - b.version)) {
    if (applied.has(migration.version)) continue
    log.info(`Applying migration ${migration.version}: ${migration.name}`)
    migrate(migration)
  }
}

/** Ensure at least one portfolio and watchlist exist for a smooth first run. */
function seedDefaults(database: Database.Database): void {
  const now = Date.now()
  const pCount = (database.prepare('SELECT COUNT(*) AS n FROM portfolios').get() as { n: number }).n
  if (pCount === 0) {
    database
      .prepare('INSERT INTO portfolios (name, base_currency, created_at, updated_at) VALUES (?, ?, ?, ?)')
      .run('Main Portfolio', 'usd', now, now)
  }
  const wCount = (database.prepare('SELECT COUNT(*) AS n FROM watchlists').get() as { n: number }).n
  if (wCount === 0) {
    database
      .prepare('INSERT INTO watchlists (name, color, sort_order, created_at) VALUES (?, ?, ?, ?)')
      .run('My Watchlist', '#8b5cf6', 0, now)
  }
}

export function getDb(): Database.Database {
  if (!db) throw new Error('Database not initialised — call initDatabase() first')
  return db
}

export function closeDatabase(): void {
  if (db) {
    db.close()
    db = null
  }
}
