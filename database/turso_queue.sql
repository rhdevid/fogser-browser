-- =============================================================================
-- Fogser Search Engine — Turso (libSQL) Crawl Queue Schema
-- Table: crawl_queue
-- =============================================================================

CREATE TABLE IF NOT EXISTS crawl_queue (
  id INTEGER PRIMARY KEY AUTOINCREMENT,
  url TEXT NOT NULL UNIQUE,
  domain TEXT NOT NULL,
  priority INTEGER NOT NULL DEFAULT 100,
  depth INTEGER NOT NULL DEFAULT 0,
  status TEXT NOT NULL DEFAULT 'pending'
    CHECK (status IN ('pending', 'processing', 'done', 'failed')),
  attempts INTEGER NOT NULL DEFAULT 0,
  last_error TEXT NOT NULL DEFAULT '',
  locked_at TEXT,
  scheduled_at TEXT NOT NULL DEFAULT (datetime('now')),
  created_at TEXT NOT NULL DEFAULT (datetime('now')),
  updated_at TEXT NOT NULL DEFAULT (datetime('now'))
);

CREATE INDEX IF NOT EXISTS idx_queue_claim
  ON crawl_queue(status, priority DESC, scheduled_at ASC, id ASC);

CREATE INDEX IF NOT EXISTS idx_queue_domain
  ON crawl_queue(domain, status);

CREATE INDEX IF NOT EXISTS idx_queue_locked
  ON crawl_queue(status, locked_at);
