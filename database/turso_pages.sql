-- =============================================================================
-- Fogser Search Engine — Turso (libSQL) Primary Pages Schema
-- Tables: pages, pages_fts (FTS5) + sync triggers + auto_boost_priority trigger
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

CREATE INDEX IF NOT EXISTS idx_pages_domain ON pages(domain);
CREATE INDEX IF NOT EXISTS idx_pages_rank ON pages(boosted DESC, priority_score DESC, updated_at DESC);
CREATE INDEX IF NOT EXISTS idx_pages_updated_at ON pages(updated_at DESC);

-- Full-Text Search virtual table synchronized automatically via triggers.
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

CREATE TRIGGER IF NOT EXISTS pages_ai AFTER INSERT ON pages BEGIN
  INSERT INTO pages_fts(rowid, title, description, keywords, h1, content, domain, url)
  VALUES (new.id, new.title, new.description, new.keywords, new.h1, new.content, new.domain, new.url);
END;

CREATE TRIGGER IF NOT EXISTS pages_ad AFTER DELETE ON pages BEGIN
  INSERT INTO pages_fts(pages_fts, rowid, title, description, keywords, h1, content, domain, url)
  VALUES ('delete', old.id, old.title, old.description, old.keywords, old.h1, old.content, old.domain, old.url);
END;

CREATE TRIGGER IF NOT EXISTS pages_au AFTER UPDATE ON pages BEGIN
  INSERT INTO pages_fts(pages_fts, rowid, title, description, keywords, h1, content, domain, url)
  VALUES ('delete', old.id, old.title, old.description, old.keywords, old.h1, old.content, old.domain, old.url);
  INSERT INTO pages_fts(rowid, title, description, keywords, h1, content, domain, url)
  VALUES (new.id, new.title, new.description, new.keywords, new.h1, new.content, new.domain, new.url);
END;

-- Automatically marks verified/high-authority domains as boosted and ensures
-- baseline authority scoring if a row is inserted directly with default score.
CREATE TRIGGER IF NOT EXISTS auto_boost_priority
AFTER INSERT ON pages
WHEN new.priority_score <= 100
BEGIN
  UPDATE pages
  SET
    boosted = CASE
      WHEN lower(new.domain) LIKE '%fogser%'
        OR lower(new.domain) LIKE '%rhdev%'
        OR lower(new.domain) LIKE '%.go.id'
        OR lower(new.domain) LIKE '%.ac.id'
        OR lower(new.domain) LIKE '%.edu'
        OR lower(new.domain) LIKE '%.gov'
        OR lower(new.domain) LIKE '%wikipedia.org'
      THEN 1
      ELSE new.boosted
    END,
    priority_score = (
      100
      + CASE
          WHEN lower(new.domain) LIKE '%.go.id'
            OR lower(new.domain) LIKE '%.ac.id'
            OR lower(new.domain) LIKE '%.edu'
            OR lower(new.domain) LIKE '%.gov'
            OR lower(new.domain) LIKE '%wikipedia.org'
          THEN 5000
          WHEN lower(new.domain) IN (
            'kompas.com',
            'detik.com',
            'tempo.co',
            'github.com',
            'rust-lang.org',
            'developer.mozilla.org',
            'stackoverflow.com'
          )
          THEN 2000
          WHEN lower(new.domain) LIKE '%.id'
            OR lower(new.domain) LIKE '%.co.id'
            OR lower(new.domain) LIKE '%.or.id'
          THEN 1500
          ELSE 0
        END
      + CASE WHEN length(trim(new.description)) = 0 THEN -500 ELSE 0 END
    ),
    updated_at = datetime('now')
  WHERE id = new.id;
END;
