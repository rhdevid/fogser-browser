-- =============================================================================
-- Fogser Search Engine — Cloudflare D1 (Account 1) Images Schema
-- Tables: images, images_fts (FTS5) + sync triggers
-- Binding: DB_IMAGES (used by worker-gateway)
-- =============================================================================

CREATE TABLE IF NOT EXISTS images (
  id INTEGER PRIMARY KEY AUTOINCREMENT,
  image_url TEXT NOT NULL UNIQUE,
  page_url TEXT NOT NULL,
  domain TEXT NOT NULL,
  alt_text TEXT NOT NULL DEFAULT '',
  title TEXT NOT NULL DEFAULT '',
  width INTEGER NOT NULL DEFAULT 0,
  height INTEGER NOT NULL DEFAULT 0,
  created_at TEXT NOT NULL DEFAULT (datetime('now')),
  updated_at TEXT NOT NULL DEFAULT (datetime('now'))
);

CREATE INDEX IF NOT EXISTS idx_images_domain ON images(domain);
CREATE INDEX IF NOT EXISTS idx_images_page_url ON images(page_url);
CREATE INDEX IF NOT EXISTS idx_images_updated_at ON images(updated_at DESC);

CREATE VIRTUAL TABLE IF NOT EXISTS images_fts USING fts5(
  alt_text,
  title,
  domain,
  page_url,
  content = 'images',
  content_rowid = 'id',
  tokenize = 'unicode61 remove_diacritics 2'
);

CREATE TRIGGER IF NOT EXISTS images_ai AFTER INSERT ON images BEGIN
  INSERT INTO images_fts(rowid, alt_text, title, domain, page_url)
  VALUES (new.id, new.alt_text, new.title, new.domain, new.page_url);
END;

CREATE TRIGGER IF NOT EXISTS images_ad AFTER DELETE ON images BEGIN
  INSERT INTO images_fts(images_fts, rowid, alt_text, title, domain, page_url)
  VALUES ('delete', old.id, old.alt_text, old.title, old.domain, old.page_url);
END;

CREATE TRIGGER IF NOT EXISTS images_au AFTER UPDATE ON images BEGIN
  INSERT INTO images_fts(images_fts, rowid, alt_text, title, domain, page_url)
  VALUES ('delete', old.id, old.alt_text, old.title, old.domain, old.page_url);
  INSERT INTO images_fts(rowid, alt_text, title, domain, page_url)
  VALUES (new.id, new.alt_text, new.title, new.domain, new.page_url);
END;
