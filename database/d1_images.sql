-- Fogser Images Schema (Cloudflare Account 1 D1: fogser-images)
CREATE TABLE IF NOT EXISTS images (
  id INTEGER PRIMARY KEY AUTOINCREMENT,
  image_url TEXT NOT NULL UNIQUE,
  page_url TEXT NOT NULL,
  domain TEXT NOT NULL,
  alt_text TEXT DEFAULT '',
  title TEXT DEFAULT '',
  width INTEGER,
  height INTEGER,
  created_at TEXT DEFAULT CURRENT_TIMESTAMP
);

CREATE VIRTUAL TABLE IF NOT EXISTS images_fts USING fts5(
  alt_text,
  title,
  domain,
  content='images',
  content_rowid='id'
);

CREATE TRIGGER IF NOT EXISTS images_ai AFTER INSERT ON images BEGIN
  INSERT INTO images_fts(rowid, alt_text, title, domain)
  VALUES (new.id, new.alt_text, new.title, new.domain);
END;

CREATE TRIGGER IF NOT EXISTS images_ad AFTER DELETE ON images BEGIN
  INSERT INTO images_fts(images_fts, rowid, alt_text, title, domain)
  VALUES ('delete', old.id, old.alt_text, old.title, old.domain);
END;

CREATE TRIGGER IF NOT EXISTS images_au AFTER UPDATE ON images BEGIN
  INSERT INTO images_fts(images_fts, rowid, alt_text, title, domain)
  VALUES ('delete', old.id, old.alt_text, old.title, old.domain);
  INSERT INTO images_fts(rowid, alt_text, title, domain)
  VALUES (new.id, new.alt_text, new.title, new.domain);
END;
