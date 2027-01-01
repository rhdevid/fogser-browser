-- =============================================================================
-- Fogser Search Engine — Curated High-Authority Seed URLs (50 Seeds)
-- Categories:
--   1. Indonesian Wikipedia & Knowledge (10)
--   2. Indonesian Government Portals .go.id (10)
--   3. Indonesian Universities .ac.id (10)
--   4. National News & Media Portals (10)
--   5. Programming & Developer Documentation (10)
-- =============================================================================

INSERT OR IGNORE INTO crawl_queue (url, domain, priority, depth, status) VALUES
  -- 1. Indonesian Wikipedia & Knowledge (Tier 1)
  ('https://id.wikipedia.org/wiki/Halaman_Utama', 'id.wikipedia.org', 8100, 0, 'pending'),
  ('https://id.wikipedia.org/wiki/Indonesia', 'id.wikipedia.org', 8100, 0, 'pending'),
  ('https://id.wikipedia.org/wiki/Peramban_web', 'id.wikipedia.org', 8100, 0, 'pending'),
  ('https://id.wikipedia.org/wiki/Mesin_pencari', 'id.wikipedia.org', 8100, 0, 'pending'),
  ('https://id.wikipedia.org/wiki/Kecerdasan_buatan', 'id.wikipedia.org', 8100, 0, 'pending'),
  ('https://id.wikipedia.org/wiki/Bahasa_pemrograman', 'id.wikipedia.org', 8100, 0, 'pending'),
  ('https://id.wikipedia.org/wiki/Jakarta', 'id.wikipedia.org', 8100, 0, 'pending'),
  ('https://id.wikipedia.org/wiki/Teknologi_informasi', 'id.wikipedia.org', 8100, 0, 'pending'),
  ('https://en.wikipedia.org/wiki/Search_engine', 'en.wikipedia.org', 8100, 0, 'pending'),
  ('https://en.wikipedia.org/wiki/Rust_(programming_language)', 'en.wikipedia.org', 8100, 0, 'pending'),

  -- 2. Indonesian Government Portals .go.id (Tier 1)
  ('https://www.indonesia.go.id/', 'indonesia.go.id', 8100, 0, 'pending'),
  ('https://www.komdigi.go.id/', 'komdigi.go.id', 8100, 0, 'pending'),
  ('https://www.kemdikbud.go.id/', 'kemdikbud.go.id', 8100, 0, 'pending'),
  ('https://www.kemenkeu.go.id/', 'kemenkeu.go.id', 8100, 0, 'pending'),
  ('https://www.kemkes.go.id/', 'kemkes.go.id', 8100, 0, 'pending'),
  ('https://www.bmkg.go.id/', 'bmkg.go.id', 8100, 0, 'pending'),
  ('https://www.bps.go.id/', 'bps.go.id', 8100, 0, 'pending'),
  ('https://www.bi.go.id/', 'bi.go.id', 8100, 0, 'pending'),
  ('https://www.brin.go.id/', 'brin.go.id', 8100, 0, 'pending'),
  ('https://www.ojk.go.id/', 'ojk.go.id', 8100, 0, 'pending'),

  -- 3. Indonesian Universities .ac.id (Tier 1)
  ('https://www.ui.ac.id/', 'ui.ac.id', 8100, 0, 'pending'),
  ('https://www.itb.ac.id/', 'itb.ac.id', 8100, 0, 'pending'),
  ('https://ugm.ac.id/', 'ugm.ac.id', 8100, 0, 'pending'),
  ('https://www.its.ac.id/', 'its.ac.id', 8100, 0, 'pending'),
  ('https://www.ipb.ac.id/', 'ipb.ac.id', 8100, 0, 'pending'),
  ('https://www.unpad.ac.id/', 'unpad.ac.id', 8100, 0, 'pending'),
  ('https://www.undip.ac.id/', 'undip.ac.id', 8100, 0, 'pending'),
  ('https://ub.ac.id/', 'ub.ac.id', 8100, 0, 'pending'),
  ('https://www.unair.ac.id/', 'unair.ac.id', 8100, 0, 'pending'),
  ('https://binus.ac.id/', 'binus.ac.id', 8100, 0, 'pending'),

  -- 4. National News & Media Portals (Tier 2 / Tier 3)
  ('https://www.kompas.com/', 'kompas.com', 5100, 0, 'pending'),
  ('https://www.detik.com/', 'detik.com', 5100, 0, 'pending'),
  ('https://www.tempo.co/', 'tempo.co', 5100, 0, 'pending'),
  ('https://www.antaranews.com/', 'antaranews.com', 4600, 0, 'pending'),
  ('https://www.cnnindonesia.com/', 'cnnindonesia.com', 4600, 0, 'pending'),
  ('https://www.cnbcindonesia.com/', 'cnbcindonesia.com', 4600, 0, 'pending'),
  ('https://www.liputan6.com/', 'liputan6.com', 4600, 0, 'pending'),
  ('https://www.republika.co.id/', 'republika.co.id', 4600, 0, 'pending'),
  ('https://tirto.id/', 'tirto.id', 4600, 0, 'pending'),
  ('https://tekno.kompas.com/', 'tekno.kompas.com', 5100, 0, 'pending'),

  -- 5. Programming & Developer Documentation (Tier 2)
  ('https://developer.mozilla.org/en-US/', 'developer.mozilla.org', 5100, 0, 'pending'),
  ('https://www.rust-lang.org/', 'rust-lang.org', 5100, 0, 'pending'),
  ('https://doc.rust-lang.org/book/', 'doc.rust-lang.org', 5100, 0, 'pending'),
  ('https://go.dev/doc/', 'go.dev', 4600, 0, 'pending'),
  ('https://github.com/', 'github.com', 5100, 0, 'pending'),
  ('https://stackoverflow.com/', 'stackoverflow.com', 5100, 0, 'pending'),
  ('https://developers.cloudflare.com/', 'developers.cloudflare.com', 4600, 0, 'pending'),
  ('https://react.dev/', 'react.dev', 4600, 0, 'pending'),
  ('https://www.typescriptlang.org/docs/', 'typescriptlang.org', 4600, 0, 'pending'),
  ('https://docs.turso.tech/', 'docs.turso.tech', 4600, 0, 'pending');
