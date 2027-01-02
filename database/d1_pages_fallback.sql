-- Fogser Fallback Pages Schema (Cloudflare Account 2 D1: fogser-pages-fallback)
CREATE TABLE IF NOT EXISTS pages_fallback (
  id INTEGER PRIMARY KEY AUTOINCREMENT,
  url TEXT NOT NULL UNIQUE,
  domain TEXT NOT NULL,
  title TEXT NOT NULL,
  description TEXT DEFAULT '',
  boosted INTEGER NOT NULL DEFAULT 0,
  authority REAL NOT NULL DEFAULT 0,
  updated_at TEXT DEFAULT CURRENT_TIMESTAMP
);

CREATE VIRTUAL TABLE IF NOT EXISTS pages_fallback_fts USING fts5(
  title,
  description,
  domain,
  url,
  content='pages_fallback',
  content_rowid='id'
);

CREATE TRIGGER IF NOT EXISTS pages_fallback_ai AFTER INSERT ON pages_fallback BEGIN
  INSERT INTO pages_fallback_fts(rowid, title, description, domain, url)
  VALUES (new.id, new.title, new.description, new.domain, new.url);
END;

CREATE TRIGGER IF NOT EXISTS pages_fallback_ad AFTER DELETE ON pages_fallback BEGIN
  INSERT INTO pages_fallback_fts(pages_fallback_fts, rowid, title, description, domain, url)
  VALUES ('delete', old.id, old.title, old.description, old.domain, old.url);
END;

CREATE TRIGGER IF NOT EXISTS pages_fallback_au AFTER UPDATE ON pages_fallback BEGIN
  INSERT INTO pages_fallback_fts(pages_fallback_fts, rowid, title, description, domain, url)
  VALUES ('delete', old.id, old.title, old.description, old.domain, old.url);
  INSERT INTO pages_fallback_fts(rowid, title, description, domain, url)
  VALUES (new.id, new.title, new.description, new.domain, new.url);
END;
