// =============================================================================
// Fogser Worker Fallback (Cloudflare Account 2)
//
// Endpoints:
//   GET  /health         — Service health check
//   GET  /search?q=...   — FTS5 search against D1 Account 2 returning BM25 + priority scores
//   POST /ingest-pages   — Protected batch page upsert (Bearer INGEST_TOKEN)
//   POST /ingest/pages   — Route alias for /ingest-pages
// =============================================================================

const MAX_QUERY_LEN = 200;
const MAX_PAGE_BATCH = 100;

function corsHeaders(env) {
  return {
    "Access-Control-Allow-Origin": env.ALLOWED_ORIGIN || "*",
    "Access-Control-Allow-Methods": "GET, POST, OPTIONS",
    "Access-Control-Allow-Headers": "Content-Type, Authorization, Accept",
    "Access-Control-Max-Age": "86400",
  };
}

function jsonResponse(body, status, env, extraHeaders = {}) {
  return new Response(JSON.stringify(body), {
    status,
    headers: {
      "Content-Type": "application/json; charset=utf-8",
      ...corsHeaders(env),
      ...extraHeaders,
    },
  });
}

function sanitizeHttpUrl(raw) {
  if (typeof raw !== "string") return "";
  const trimmed = raw.trim();
  if (!trimmed || trimmed.length > 2048) return "";
  try {
    const parsed = new URL(trimmed);
    if (parsed.protocol !== "http:" && parsed.protocol !== "https:") {
      return "";
    }
    return parsed.toString();
  } catch {
    return "";
  }
}

function extractDomain(rawUrl, fallbackDomain = "") {
  if (typeof fallbackDomain === "string" && fallbackDomain.trim()) {
    return fallbackDomain.trim().replace(/^www\./i, "").slice(0, 255);
  }
  try {
    return new URL(rawUrl).hostname.replace(/^www\./i, "").slice(0, 255);
  } catch {
    return "";
  }
}

function clampInt(raw, fallback, min, max) {
  const n = Number.parseInt(String(raw ?? ""), 10);
  if (!Number.isFinite(n)) return fallback;
  return Math.max(min, Math.min(max, n));
}

function buildFtsQuery(rawQuery) {
  const tokens = rawQuery
    .toLowerCase()
    .replace(/["'^*()[\]{}:~+\-]/g, " ")
    .split(/\s+/)
    .map((t) => t.trim())
    .filter((t) => t.length >= 1)
    .slice(0, 10);

  if (tokens.length === 0) return "";
  return tokens.map((t) => `"${t}"*`).join(" AND ");
}

function timingSafeEqual(a, b) {
  const enc = new TextEncoder();
  const ab = enc.encode(a);
  const bb = enc.encode(b);
  if (ab.length !== bb.length) return false;
  let diff = 0;
  for (let i = 0; i < ab.length; i += 1) {
    diff |= ab[i] ^ bb[i];
  }
  return diff === 0;
}

function isAuthorized(request, env) {
  const expected = env.INGEST_TOKEN;
  if (!expected) return false;
  const auth = request.headers.get("Authorization") || "";
  if (!auth.startsWith("Bearer ")) return false;
  const provided = auth.slice(7).trim();
  if (!provided) return false;
  return timingSafeEqual(provided, expected);
}

async function handleSearch(request, env) {
  const url = new URL(request.url);
  const rawQuery = (url.searchParams.get("q") || "").trim().slice(0, MAX_QUERY_LEN);
  if (!rawQuery) {
    return jsonResponse(
      { query: "", source: "d1-fallback", total: 0, results: [] },
      200,
      env
    );
  }
  if (!env.DB_PAGES_FALLBACK) {
    return jsonResponse({ error: "DB_PAGES_FALLBACK binding not configured" }, 500, env);
  }

  const defaultLimit = clampInt(env.DEFAULT_LIMIT, 20, 1, 50);
  const maxLimit = clampInt(env.MAX_LIMIT, 50, 1, 100);
  const limit = clampInt(url.searchParams.get("limit"), defaultLimit, 1, maxLimit);
  const offset = clampInt(url.searchParams.get("offset"), 0, 0, 500);
  const ftsQuery = buildFtsQuery(rawQuery);

  try {
    let stmt;
    if (ftsQuery) {
      stmt = env.DB_PAGES_FALLBACK.prepare(
        `
        SELECT p.url, p.domain, p.title, p.description, p.keywords, p.h1,
               p.boosted, p.priority_score, bm25(pages_fts) AS bm25_score
        FROM pages_fts f
        JOIN pages p ON p.id = f.rowid
        WHERE pages_fts MATCH ?
        ORDER BY p.boosted DESC, p.priority_score DESC, bm25(pages_fts) ASC
        LIMIT ? OFFSET ?
      `
      ).bind(ftsQuery, limit, offset);
    } else {
      const like = `%${rawQuery.toLowerCase()}%`;
      stmt = env.DB_PAGES_FALLBACK.prepare(
        `
        SELECT url, domain, title, description, keywords, h1,
               boosted, priority_score, 0.0 AS bm25_score
        FROM pages
        WHERE lower(title) LIKE ? OR lower(description) LIKE ? OR lower(domain) LIKE ?
        ORDER BY boosted DESC, priority_score DESC, updated_at DESC
        LIMIT ? OFFSET ?
      `
      ).bind(like, like, like, limit, offset);
    }

    const { results } = await stmt.all();
    const mapped = (results || [])
      .filter((row) => sanitizeHttpUrl(row.url))
      .map((row) => ({
        url: String(row.url),
        domain: extractDomain(String(row.url), String(row.domain || "")),
        title: String(row.title || row.url),
        description: String(row.description || ""),
        keywords: String(row.keywords || ""),
        h1: String(row.h1 || ""),
        boosted: Boolean(Number(row.boosted) === 1 || row.boosted === true),
        priority_score: Number(row.priority_score ?? 100),
        bm25_score: Number(row.bm25_score ?? 0),
      }));

    return jsonResponse(
      {
        query: rawQuery,
        source: "d1-fallback",
        total: mapped.length,
        results: mapped,
      },
      200,
      env,
      { "Cache-Control": "public, max-age=600" }
    );
  } catch (err) {
    return jsonResponse(
      { error: err instanceof Error ? err.message : "Fallback query failed" },
      500,
      env
    );
  }
}

async function handleIngestPages(request, env) {
  if (!isAuthorized(request, env)) {
    return jsonResponse({ error: "Unauthorized" }, 401, env);
  }
  if (!env.DB_PAGES_FALLBACK) {
    return jsonResponse({ error: "DB_PAGES_FALLBACK binding not configured" }, 500, env);
  }

  let body;
  try {
    body = await request.json();
  } catch {
    return jsonResponse({ error: "Invalid JSON body" }, 400, env);
  }

  const incoming = Array.isArray(body?.pages) ? body.pages : [];
  if (incoming.length === 0) {
    return jsonResponse({ inserted: 0, skipped: 0 }, 200, env);
  }

  const batchItems = incoming.slice(0, MAX_PAGE_BATCH);
  const statements = [];
  let skipped = 0;

  for (const item of batchItems) {
    const pageUrl = sanitizeHttpUrl(item?.url);
    if (!pageUrl) {
      skipped += 1;
      continue;
    }

    const domain = extractDomain(pageUrl, item?.domain);
    const title = String(item?.title || domain || pageUrl).trim().slice(0, 300);
    const description = String(item?.description || "").trim().slice(0, 600);
    const keywords = String(item?.keywords || "").trim().slice(0, 400);
    const h1 = String(item?.h1 || "").trim().slice(0, 300);
    const content = String(item?.content || "").trim().slice(0, 20000);
    const language = String(item?.language || "en").trim().slice(0, 16);
    const httpStatus = clampInt(item?.http_status, 200, 100, 599);
    const boosted = item?.boosted ? 1 : 0;
    const priorityScore = clampInt(item?.priority_score ?? item?.priority, 100, -1000, 20000);

    statements.push(
      env.DB_PAGES_FALLBACK.prepare(
        `
        INSERT INTO pages (url, domain, title, description, keywords, h1, content, language, http_status, boosted, priority_score, crawled_at, updated_at)
        VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, datetime('now'), datetime('now'))
        ON CONFLICT(url) DO UPDATE SET
          domain = excluded.domain,
          title = excluded.title,
          description = CASE WHEN excluded.description != '' THEN excluded.description ELSE pages.description END,
          keywords = CASE WHEN excluded.keywords != '' THEN excluded.keywords ELSE pages.keywords END,
          h1 = CASE WHEN excluded.h1 != '' THEN excluded.h1 ELSE pages.h1 END,
          content = CASE WHEN excluded.content != '' THEN excluded.content ELSE pages.content END,
          language = excluded.language,
          http_status = excluded.http_status,
          boosted = MAX(pages.boosted, excluded.boosted),
          priority_score = excluded.priority_score,
          crawled_at = datetime('now'),
          updated_at = datetime('now')
      `
      ).bind(
        pageUrl,
        domain,
        title,
        description,
        keywords,
        h1,
        content,
        language,
        httpStatus,
        boosted,
        priorityScore
      )
    );
  }

  if (statements.length === 0) {
    return jsonResponse({ inserted: 0, skipped }, 200, env);
  }

  try {
    await env.DB_PAGES_FALLBACK.batch(statements);
    return jsonResponse({ inserted: statements.length, skipped }, 200, env);
  } catch (err) {
    return jsonResponse(
      { error: err instanceof Error ? err.message : "Database write failed" },
      500,
      env
    );
  }
}

export default {
  async fetch(request, env) {
    if (request.method === "OPTIONS") {
      return new Response(null, { status: 204, headers: corsHeaders(env) });
    }

    const url = new URL(request.url);
    const path = url.pathname.replace(/\/+$/, "") || "/";

    if (request.method === "GET" && (path === "/" || path === "/health")) {
      return jsonResponse({ status: "ok", service: "fogser-worker-fallback" }, 200, env);
    }

    if (request.method === "GET" && path === "/search") {
      return handleSearch(request, env);
    }

    if (request.method === "POST" && (path === "/ingest-pages" || path === "/ingest/pages")) {
      return handleIngestPages(request, env);
    }

    return jsonResponse({ error: "Not found" }, 404, env);
  },
};
