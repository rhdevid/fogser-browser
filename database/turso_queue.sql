-- Fogser Crawl Queue Schema (Turso / libSQL)
-- Run this in your Turso QUEUE database (can be the same database as pages or separate).

CREATE TABLE IF NOT EXISTS crawl_queue (
  id INTEGER PRIMARY KEY AUTOINCREMENT,
  url TEXT NOT NULL UNIQUE,
  domain TEXT NOT NULL,
  depth INTEGER NOT NULL DEFAULT 0,
  priority INTEGER NOT NULL DEFAULT 0,
  status TEXT NOT NULL DEFAULT 'pending', -- pending | processing | done | failed
  attempts INTEGER NOT NULL DEFAULT 0,
  last_error TEXT DEFAULT '',
  locked_at TEXT,
  created_at TEXT DEFAULT CURRENT_TIMESTAMP,
  updated_at TEXT DEFAULT CURRENT_TIMESTAMP
);

CREATE INDEX IF NOT EXISTS idx_crawl_queue_claim
  ON crawl_queue (status, priority DESC, depth ASC, id ASC);

CREATE INDEX IF NOT EXISTS idx_crawl_queue_domain
  ON crawl_queue (domain, status);
