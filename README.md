# Fogser Search Engine & Browser Monorepo

A production-oriented, multi-database search engine and cross-platform browser monorepo engineered by **RHDev**. Fogser combines a concurrent **Go** web crawler, **Turso (libSQL)** primary full-text index & queue, dual **Cloudflare D1** edge databases across two accounts, a hybrid-ranking **Cloudflare Worker Gateway** with edge caching and **Fogser V1.0** RAG summarization (Groq -> Cloudflare Workers AI fallback), plus both a **React 19** web client and a native **Rust (`eframe`/`egui` + `wry`)** desktop browser.

---

## Architecture

```text
                                 ┌─────────────────────────────────────────┐
                                 │        Fogser Clients (Web / Rust)      │
                                 │  React 19 + Vite  |  egui + wry WebView │
                                 └────────────────────┬────────────────────┘
                                                      │ GET /search, /images, /ai
                                                      ▼
                                 ┌─────────────────────────────────────────┐
                                 │   worker-gateway (Cloudflare Acct 1)    │
                                 │  • caches.default (10-min TTL)          │
                                 │  • Hybrid Rank: Authority + BM25 + Title│
                                 │  • Fogser V1.0 RAG (Groq -> Workers AI) │
                                 │  • POST /ingest-images (Bearer Auth)    │
                                 └──────┬───────────────────┬──────────────┘
                          parallel FTS5 │                   │ FTS5 failover
                    ┌───────────────────┘                   └───────────────────┐
                    ▼                                                           ▼
     ┌──────────────────────────────┐                        ┌──────────────────────────────────┐
     │   Turso libSQL (Account 1)   │                        │ worker-fallback (Cloudflare Acct2)│
     │  • pages + pages_fts (FTS5)  │                        │  • GET /search (pages_fts)       │
     │  • crawl_queue               │                        │  • POST /ingest-pages (Bearer)   │
     └──────────────▲───────────────┘                        └────────────────▲─────────────────┘
                    │ batch writes (2x fail -> circuit open)                  │ D1 Account 2
                    │                                                         │ fallback writes
     ┌──────────────┴─────────────────────────────────────────────────────────┴─────────────────┐
     │                     crawler-go (GitHub Actions Hourly Cron)                              │
     │  • 50 goroutines, 100 URL batch, max 2 req/s per domain, 20-min safe deadline            │
     │  • filter.go (anti-spam, tracking stripper, SSRF guard, robots noindex)                  │
     │  • scorer.go (Tier 1/2/3 authority + homepage bonus - empty meta penalty)                │
     │  • Image extractor (strict alt-text validation -> worker-gateway /ingest-images)         │
     └──────────────────────────────────────────────────────────────────────────────────────────┘
```

---

## Repository Layout

```text
fogser/
├── .github/workflows/
│   ├── crawler.yml              # Hourly Go crawl + auto-commit last_crawl.txt [skip ci]
│   ├── build-rust.yml           # Release builds for Windows, macOS, and Linux (+ GH Releases)
│   └── build-web.yml            # Type-check & production Vite build
├── src/ & index.html & ...      # React 19 web client (kept at root for live preview hosting)
├── rust/                        # Native Rust desktop browser (eframe/egui 0.31 + wry 0.50)
├── frontend/README.md           # Integration guide & optional standalone frontend/ move steps
├── worker-gateway/              # Cloudflare Worker Account 1 (Search, Images, AI V1.0, Ingest)
│   ├── wrangler.toml
│   └── src/index.js
├── worker-fallback/             # Cloudflare Worker Account 2 (Fallback Search & Ingest Pages)
│   ├── wrangler.toml
│   └── src/index.js
├── crawler-go/                  # Modular concurrent Go crawler
│   ├── go.mod
│   ├── models.go
│   ├── filter.go
│   ├── scorer.go
│   ├── turso.go
│   ├── d1.go
│   ├── crawler.go
│   └── main.go
└── database/                    # SQL schemas & curated initial seeds
    ├── turso_pages.sql          # pages + pages_fts + auto_boost_priority trigger
    ├── turso_queue.sql          # crawl_queue + claim/lock indexes
    ├── d1_images.sql            # D1 Account 1 images + images_fts
    ├── d1_pages_fallback.sql    # D1 Account 2 pages + pages_fts
    └── seed.sql                 # 50 curated high-authority seed URLs
```

---

## Five Search Quality Pillars

1. **URL Normalization & Anti-Spam (`crawler-go/filter.go`)**
   - Strips analytics and session query parameters (`utm_*`, `fbclid`, `gclid`, `ref`, `session`, etc.) and `#fragment`.
   - Rejects binary/media extensions (`.zip`, `.exe`, `.mp4`, `.mp3`, `.iso`, `.dmg`, `.pdf`, etc.).
   - Drops low-value utility/pagination paths (`/login`, `/signup`, `/cart`, `/wp-admin`, `/tag/`, `/page/`).
   - Enforces maximum path depth (`<= 4` segments) and maximum URL length (`<= 120` characters).
   - Honors `<meta name="robots" content="noindex">` and blocks loopback/RFC1918 hosts against SSRF.
2. **Tiered Authority Scoring (`crawler-go/scorer.go`)**
   - Base score: **`100`**
   - Tier 1 (**`+5000`**): `.go.id`, `.ac.id`, `.edu`, `.gov`, `wikipedia.org`
   - Tier 2 (**`+2000`**): `kompas.com`, `detik.com`, `tempo.co`, `github.com`, `rust-lang.org`, `developer.mozilla.org`, `stackoverflow.com`
   - Tier 3 (**`+1500`**): remaining Indonesian domains (`.id`, `.co.id`, `.or.id`)
   - Homepage / short-path bonus (**`+3000`**): path is `/` or shorter than 35 characters
   - Missing meta description penalty (**`-500`**)
3. **Resilient Concurrency & Circuit Breaker (`crawler-go/crawler.go`, `turso.go`, `d1.go`)**
   - Runs **50 goroutines** over **100-URL batches** with a strict **2 req/sec per-domain** limiter and a **20-minute** graceful deadline.
   - Extracts `title`, `description`, `keywords`, `h1`, body text, and `<img>` records with valid non-empty `alt` attributes.
   - Trips a **2-failure circuit breaker** on Turso writes and redirects all remaining writes for the session to Cloudflare D1 Account 2 (`worker-fallback`).
4. **Hybrid Ranking & Edge Caching (`worker-gateway/src/index.js`)**
   - Queries Turso Account 1 and D1 Account 2 concurrently via FTS5.
   - Ranks deduplicated results using:
     ```text
     rank_score = (priority_score * 0.7) + (abs(bm25_score) * 100) + exactTitleBonus
     ```
     (`+1500` for an exact title phrase match, `+500` when all query tokens match the title).
   - Caches `GET /search`, `GET /images`, and `GET /ai` responses in **`caches.default`** for **10 minutes** (`X-Fogser-Cache: HIT|MISS`).
5. **Fogser V1.0 RAG AI Assistant (`GET /ai?q=...`)**
   - Retrieves the top 5 hybrid-ranked results as grounded context.
   - Primary inference: **Groq (`llama-3.3-70b-versatile`)**.
   - Automatic failover on timeout, error, or rate limit: **Cloudflare Workers AI (`@cf/meta/llama-3.3-70b-instruct-fp8-fast`)**.

---

## Gateway API Reference

| Method | Endpoint | Auth | Description |
| --- | --- | --- | --- |
| `GET` | `/health` | Public | Returns gateway health status and version |
| `GET` | `/search?q=<query>&limit=20&offset=0` | Public | Hybrid-ranked results + D1 image previews (10m edge cache) |
| `GET` | `/images?q=<query>&limit=24&offset=0` | Public | Dedicated D1 Account 1 `images_fts` query (10m edge cache) |
| `GET` | `/ai?q=<query>` | Public | Fogser V1.0 RAG summary with source citations (10m edge cache) |
| `POST` | `/ingest-images` | Bearer `INGEST_TOKEN` | Batch upsert validated images into D1 Account 1 |
| `POST` | `/ingest-pages` *(fallback worker)* | Bearer `INGEST_TOKEN` | Batch upsert fallback pages into D1 Account 2 |

---

## Provisioning & Deployment Runbook

### 1. Initialize Databases

```bash
# Turso (Account 1) — apply schemas and 50 curated high-authority seeds
turso db shell <your-db-name> < database/turso_pages.sql
turso db shell <your-db-name> < database/turso_queue.sql
turso db shell <your-db-name> < database/seed.sql

# Cloudflare D1 (Account 1) — Images Index
cd worker-gateway
wrangler d1 create fogser-images
# Update database_id in worker-gateway/wrangler.toml
wrangler d1 execute fogser-images --remote --file=../database/d1_images.sql

# Cloudflare D1 (Account 2) — Fallback Pages Index
cd ../worker-fallback
wrangler d1 create fogser-pages-fallback
# Update database_id in worker-fallback/wrangler.toml
wrangler d1 execute fogser-pages-fallback --remote --file=../database/d1_pages_fallback.sql
```

### 2. Deploy Cloudflare Workers

Secrets are never committed to source control. Provision them via Wrangler CLI:

```bash
# Account 2 — Fallback Worker
cd worker-fallback
wrangler secret put INGEST_TOKEN
wrangler deploy

# Account 1 — Gateway Worker
cd ../worker-gateway
# Set FALLBACK_WORKER_URL in wrangler.toml to the deployed fallback URL
wrangler secret put TURSO_DATABASE_URL   # or TURSO_PAGES_URL
wrangler secret put TURSO_AUTH_TOKEN     # or TURSO_PAGES_TOKEN
wrangler secret put GROQ_API_KEY
wrangler secret put INGEST_TOKEN
wrangler deploy
```

### 3. Configure GitHub Actions Secrets

Under **Repository Settings -> Secrets and variables -> Actions**, configure:

| Secret | Required | Purpose |
| --- | --- | --- |
| `TURSO_PAGES_URL` / `TURSO_DATABASE_URL` | Yes | Primary Turso HTTP/libSQL database URL |
| `TURSO_PAGES_TOKEN` / `TURSO_AUTH_TOKEN` | Yes | Turso read/write auth token |
| `TURSO_QUEUE_URL` / `TURSO_QUEUE_TOKEN` | Optional | Separate Turso queue DB (defaults to pages DB) |
| `GATEWAY_WORKER_URL` | Recommended | Base URL of `worker-gateway` (no trailing slash) |
| `GATEWAY_INGEST_TOKEN` | Recommended | Matches `INGEST_TOKEN` on `worker-gateway` |
| `WORKER_FALLBACK_URL` | Recommended | Base URL of `worker-fallback` (no trailing slash) |
| `FALLBACK_INGEST_TOKEN` | Recommended | Matches `INGEST_TOKEN` on `worker-fallback` |
| `SEED_URLS` | Optional | Comma-separated fallback seeds when queue is empty |

---

## Local Development

```bash
# Web Client
npm install
npm run dev

# Native Rust Desktop Browser
cd rust
cargo run --release

# Go Crawler (dry check with env vars loaded)
cd crawler-go
go mod tidy
go run .
```

---

## Security Practices

- All database queries use **parameterized bindings** (Turso HTTP pipeline args & D1 `.bind()`).
- Ingest endpoints enforce **constant-time Bearer token comparison** (`timingSafeEqual`).
- Crawler blocks loopback, link-local, and RFC1918 private addresses on both initial fetches and HTTP redirects (**SSRF protection**).
- No API keys, database tokens, or ingest secrets are committed in code, configs, or workflow files.
