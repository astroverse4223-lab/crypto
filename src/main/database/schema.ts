/**
 * Ordered schema migrations. Each entry runs exactly once and is tracked in
 * the `_migrations` table. Never edit an already-shipped migration — append a
 * new one instead.
 */
export interface Migration {
  version: number
  name: string
  sql: string
}

export const MIGRATIONS: Migration[] = [
  {
    version: 1,
    name: 'initial',
    sql: `
      CREATE TABLE settings (
        key   TEXT PRIMARY KEY,
        value TEXT NOT NULL
      );

      CREATE TABLE portfolios (
        id           INTEGER PRIMARY KEY AUTOINCREMENT,
        name         TEXT NOT NULL,
        base_currency TEXT NOT NULL DEFAULT 'usd',
        created_at   INTEGER NOT NULL,
        updated_at   INTEGER NOT NULL
      );

      CREATE TABLE transactions (
        id            INTEGER PRIMARY KEY AUTOINCREMENT,
        portfolio_id  INTEGER NOT NULL REFERENCES portfolios(id) ON DELETE CASCADE,
        coin_id       TEXT NOT NULL,
        symbol        TEXT NOT NULL,
        type          TEXT NOT NULL,
        quantity      REAL NOT NULL,
        price_per_coin REAL NOT NULL,
        fee           REAL NOT NULL DEFAULT 0,
        timestamp     INTEGER NOT NULL,
        notes         TEXT,
        tags          TEXT
      );
      CREATE INDEX idx_tx_portfolio ON transactions(portfolio_id);
      CREATE INDEX idx_tx_coin ON transactions(coin_id);

      CREATE TABLE portfolio_snapshots (
        id           INTEGER PRIMARY KEY AUTOINCREMENT,
        portfolio_id INTEGER NOT NULL REFERENCES portfolios(id) ON DELETE CASCADE,
        timestamp    INTEGER NOT NULL,
        total_value  REAL NOT NULL,
        total_cost   REAL NOT NULL
      );
      CREATE INDEX idx_snap_portfolio ON portfolio_snapshots(portfolio_id);

      CREATE TABLE watchlists (
        id         INTEGER PRIMARY KEY AUTOINCREMENT,
        name       TEXT NOT NULL,
        color      TEXT NOT NULL DEFAULT '#8b5cf6',
        sort_order INTEGER NOT NULL DEFAULT 0,
        created_at INTEGER NOT NULL
      );

      CREATE TABLE watchlist_items (
        id           INTEGER PRIMARY KEY AUTOINCREMENT,
        watchlist_id INTEGER NOT NULL REFERENCES watchlists(id) ON DELETE CASCADE,
        coin_id      TEXT NOT NULL,
        symbol       TEXT NOT NULL,
        notes        TEXT,
        tags         TEXT,
        sort_order   INTEGER NOT NULL DEFAULT 0,
        UNIQUE(watchlist_id, coin_id)
      );
      CREATE INDEX idx_wli_list ON watchlist_items(watchlist_id);

      CREATE TABLE alerts (
        id            INTEGER PRIMARY KEY AUTOINCREMENT,
        coin_id       TEXT,
        symbol        TEXT,
        kind          TEXT NOT NULL,
        threshold     REAL NOT NULL,
        vs_currency   TEXT NOT NULL DEFAULT 'usd',
        enabled       INTEGER NOT NULL DEFAULT 1,
        repeat        INTEGER NOT NULL DEFAULT 0,
        note          TEXT,
        last_triggered INTEGER,
        created_at    INTEGER NOT NULL
      );

      CREATE TABLE news_bookmarks (
        id           TEXT PRIMARY KEY,
        title        TEXT NOT NULL,
        link         TEXT NOT NULL,
        source       TEXT NOT NULL,
        category     TEXT NOT NULL,
        summary      TEXT NOT NULL,
        published_at INTEGER NOT NULL,
        image_url    TEXT,
        bookmarked_at INTEGER NOT NULL
      );

      CREATE TABLE wallets (
        id         INTEGER PRIMARY KEY AUTOINCREMENT,
        label      TEXT NOT NULL,
        address    TEXT NOT NULL,
        chain      TEXT NOT NULL,
        created_at INTEGER NOT NULL,
        UNIQUE(address, chain)
      );

      CREATE TABLE calendar_events (
        id          INTEGER PRIMARY KEY AUTOINCREMENT,
        title       TEXT NOT NULL,
        description TEXT,
        category    TEXT NOT NULL DEFAULT 'general',
        date        INTEGER NOT NULL,
        coin_id     TEXT,
        reminder    INTEGER NOT NULL DEFAULT 0,
        created_at  INTEGER NOT NULL
      );
    `
  }
]
