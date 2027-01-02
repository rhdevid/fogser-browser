-- Fogser Initial Seed URLs (run in your Turso QUEUE database)
INSERT OR IGNORE INTO crawl_queue (url, domain, depth, priority, status) VALUES
  ('https://fogser.aurvezly.biz.id/', 'fogser.aurvezly.biz.id', 0, 100, 'pending'),
  ('https://id.wikipedia.org/wiki/Halaman_Utama', 'id.wikipedia.org', 0, 90, 'pending'),
  ('https://en.wikipedia.org/wiki/Main_Page', 'en.wikipedia.org', 0, 85, 'pending'),
  ('https://developer.mozilla.org/en-US/', 'developer.mozilla.org', 0, 85, 'pending'),
  ('https://doc.rust-lang.org/book/', 'doc.rust-lang.org', 0, 80, 'pending'),
  ('https://go.dev/doc/', 'go.dev', 0, 80, 'pending'),
  ('https://react.dev/', 'react.dev', 0, 80, 'pending'),
  ('https://developers.cloudflare.com/', 'developers.cloudflare.com', 0, 80, 'pending'),
  ('https://docs.turso.tech/', 'docs.turso.tech', 0, 75, 'pending'),
  ('https://github.com/explore', 'github.com', 0, 75, 'pending'),
  ('https://news.ycombinator.com/', 'news.ycombinator.com', 0, 70, 'pending'),
  ('https://www.bbc.com/indonesia', 'bbc.com', 0, 70, 'pending'),
  ('https://www.antaranews.com/', 'antaranews.com', 0, 68, 'pending'),
  ('https://stackoverflow.com/questions', 'stackoverflow.com', 0, 65, 'pending');
