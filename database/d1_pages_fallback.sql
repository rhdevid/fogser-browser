-- =============================================================================
-- Fogser Search Engine — Cloudflare D1 (Account 2) Fallback Pages Schema
-- Tables: pages, pages_fts (FTS5) + sync triggers
-- Binding: DB_PAGES_FALLBACK (used by worker-fallback)
-- =============================================================================

CREATE TABLE IF NOT EXISTS pages (
  id INTEGER PRIMARY KEY AUTOINCREMENT,
  url TEXT NOT NULL UNIQUE,
  domain TEXT NOT NULL,
  title TEXT NOT NULL,
  description TEXT NOT NULL DEFAULT '',
  keywords TEXT NOT NULL DEFAULT '',
  h1 TEXT NOT NULL DEFAULT '',
  content TEXT NOT NULL DEFAULT '',
  language TEXT NOT NULL DEFAULT 'en',
  http_status INTEGER NOT NULL DEFAULT 200,
  boosted INTEGER NOT NULL DEFAULT 0 CHECK (boosted IN (0, 1)),
  priority_score INTEGER NOT NULL DEFAULT 100,
  crawled_at TEXT NOT NULL DEFAULT (datetime('now')),
  updated_at TEXT NOT NULL DEFAULT (datetime('now'))
);

CREATE INDEX IF NOT EXISTS idx_fallback_pages_domain ON pages(domain);
CREATE INDEX IF NOT EXISTS idx_fallback_pages_rank ON pages(boosted DESC, priority_score DESC, updated_at DESC);
CREATE INDEX IF NOT EXISTS idx_fallback_pages_updated_at ON pages(updated_at DESC);

CREATE VIRTUAL TABLE IF NOT EXISTS pages_fts USING fts5(
  title,
  description,
  keywords,
  h1,
  content,
  domain,
  url,
  content = 'pages',
  content_rowid = 'id',
  tokenize = 'unicode61 remove_diacritics 2'
);

CREATE TRIGGER IF NOT EXISTS fallback_pages_ai AFTER INSERT ON pages BEGIN
  INSERT INTO pages_fts(rowid, title, description, keywords, h1, content, domain, url)
  VALUES (new.id, new.title, new.description, new.keywords, new.h1, new.content, new.domain, new.url);
END;

CREATE TRIGGER IF NOT EXISTS fallback_pages_ad AFTER DELETE ON pages BEGIN
  INSERT INTO pages_fts(pages_fts, rowid, title, description, keywords, h1, content, domain, url)
  VALUES ('delete', old.id, old.title, old.description, old.keywords, old.h1, old.content, old.domain, old.url);
END;

CREATE TRIGGER IF NOT EXISTS fallback_pages_au AFTER UPDATE ON pages BEGIN
  INSERT INTO pages_fts(pages_fts, rowid, title, description, keywords, h1, content, domain, url)
  VALUES ('delete', old.id, old.title, old.description, old.keywords, old.h1, old.content, old.domain, old.url);
  INSERT INTO pages_fts(rowid, title, description, keywords, h1, content, domain, url)
  VALUES (new.id, new.title, new.description, new.keywords, new.h1, new.content, new.domain, new.url);
END;
