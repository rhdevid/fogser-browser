const DEFAULT_ALLOWED_ORIGIN = "https://fogser.aurvezly.biz.id";
const DEFAULT_LIMIT = 20;
const MAX_LIMIT = 50;
const MAX_QUERY_LEN = 200;

function getAllowedOrigin(env) {
  return String(env.ALLOWED_ORIGIN || DEFAULT_ALLOWED_ORIGIN)
    .trim()
    .replace(/\/+$/, "");
}

function getCorsHeaders(env) {
  return {
    "Access-Control-Allow-Origin": getAllowedOrigin(env),
    "Access-Control-Allow-Methods": "GET, POST, OPTIONS",
    "Access-Control-Allow-Headers": "Content-Type, Authorization",
    Vary: "Origin",
  };
}

function jsonResponse(payload, status, env) {
  return new Response(JSON.stringify(payload), {
    status,
    headers: {
      "Content-Type": "application/json; charset=utf-8",
      ...getCorsHeaders(env),
    },
  });
}

function clampInt(value, fallback, min, max) {
  const parsed = Number.parseInt(String(value ?? ""), 10);
  if (!Number.isFinite(parsed)) return fallback;
  return Math.min(max, Math.max(min, parsed));
}

function timingSafeEqual(a, b) {
  const enc = new TextEncoder();
  const ab = enc.encode(String(a || ""));
  const bb = enc.encode(String(b || ""));
  if (ab.length !== bb.length || ab.length === 0) return false;
  let diff = 0;
  for (let i = 0; i < ab.length; i += 1) {
    diff |= ab[i] ^ bb[i];
  }
  return diff === 0;
}

function isAuthorized(request, expected) {
  if (!expected) return false;
  const auth = request.headers.get("Authorization") || "";
  if (!auth.startsWith("Bearer ")) return false;
  const token = auth.slice("Bearer ".length).trim();
  return timingSafeEqual(token, expected);
}

function isAllowedBrowserOriginIfPresent(request, env) {
  const allowed = getAllowedOrigin(env);
  const origin = request.headers.get("Origin");
  if (origin && origin.trim().replace(/\/+$/, "") !== allowed) {
    return false;
  }
  return true;
}

function buildFtsQuery(raw) {
  const tokens = String(raw || "")
    .toLowerCase()
    .replace(/[^\p{L}\p{N}\s]+/gu, " ")
    .split(/\s+/)
    .filter((t) => t.length >= 2)
    .slice(0, 8);
  if (tokens.length === 0) return "";
  return tokens.map((t) => `"${t}"*`).join(" AND ");
}

function normalizeDomain(urlStr) {
  try {
    return new URL(urlStr).hostname.replace(/^www\./i, "").toLowerCase();
  } catch {
    return "";
  }
}

async function handleSearch(request, env) {
  if (!env.DB_PAGES_FALLBACK) {
    return jsonResponse({ error: "DB_PAGES_FALLBACK binding not configured", results: [] }, 500, env);
  }

  const url = new URL(request.url);
  const rawQuery = (url.searchParams.get("q") || "").trim().slice(0, MAX_QUERY_LEN);
  if (!rawQuery) {
    return jsonResponse({ error: "Missing query parameter 'q'" }, 400, env);
  }

  const defaultLimit = clampInt(env.DEFAULT_LIMIT, DEFAULT_LIMIT, 1, 50);
  const maxLimit = clampInt(env.MAX_LIMIT, MAX_LIMIT, 1, 100);
  const limit = clampInt(url.searchParams.get("limit"), defaultLimit, 1, maxLimit);
  const offset = clampInt(url.searchParams.get("offset"), 0, 0, 1000);

  const fts = buildFtsQuery(rawQuery);
  const likeTerm = `%${rawQuery.toLowerCase()}%`;

  try {
    let stmt;
    if (fts) {
      stmt = env.DB_PAGES_FALLBACK.prepare(
        `
          SELECT p.url, p.domain, p.title, p.description,
                 COALESCE(p.boosted, 0) AS boosted,
                 COALESCE(p.authority, 0) AS rank_score
          FROM pages_fallback_fts f
          JOIN pages_fallback p ON p.id = f.rowid
          WHERE pages_fallback_fts MATCH ?1
          ORDER BY p.boosted DESC, bm25(pages_fallback_fts) ASC, p.authority DESC
          LIMIT ?2 OFFSET ?3
        `
      ).bind(fts, limit, offset);
    } else {
      stmt = env.DB_PAGES_FALLBACK.prepare(
        `
          SELECT url, domain, title, description,
                 COALESCE(boosted, 0) AS boosted,
                 COALESCE(authority, 0) AS rank_score
          FROM pages_fallback
          WHERE LOWER(title) LIKE ?1 OR LOWER(description) LIKE ?1 OR LOWER(url) LIKE ?1
          ORDER BY boosted DESC, authority DESC
          LIMIT ?2 OFFSET ?3
        `
      ).bind(likeTerm, limit, offset);
    }
    const { results } = await stmt.all();
    const mapped = (Array.isArray(results) ? results : []).map((row) => ({
      url: String(row.url || ""),
      domain: String(row.domain || normalizeDomain(row.url || "")),
      title: String(row.title || row.url || "Untitled"),
      description: String(row.description || ""),
      boosted: Number(row.boosted || 0) > 0,
      rank_score: Number(row.rank_score || 0),
    }));
    return jsonResponse({ query: rawQuery, total: mapped.length, source: "d1-fallback", results: mapped }, 200, env);
  } catch {
    return jsonResponse({ query: rawQuery, total: 0, source: "d1-fallback", results: [] }, 200, env);
  }
}

async function handleIngest(request, env) {
  if (!isAuthorized(request, env.INGEST_TOKEN)) {
    return jsonResponse({ error: "Unauthorized" }, 401, env);
  }
  if (!env.DB_PAGES_FALLBACK) {
    return jsonResponse({ error: "DB_PAGES_FALLBACK binding not configured" }, 500, env);
  }

  let body;
  try {
    body = await request.json();
  } catch {
    return jsonResponse({ error: "Invalid JSON payload" }, 400, env);
  }

  const items = Array.isArray(body?.pages) ? body.pages : Array.isArray(body) ? body : [];
  if (items.length === 0) {
    return jsonResponse({ inserted: 0 }, 200, env);
  }

  const statements = [];
  for (const item of items.slice(0, 200)) {
    const pageUrl = String(item?.url || "").trim();
    if (!pageUrl || !/^https?:\/\//i.test(pageUrl)) continue;
    const domain = String(item?.domain || normalizeDomain(pageUrl));
    const title = String(item?.title || pageUrl).slice(0, 300);
    const description = String(item?.description || "").slice(0, 600);
    const boosted = item?.boosted ? 1 : 0;
    const authority = Number.isFinite(Number(item?.authority || item?.rank_score))
      ? Number(item.authority || item.rank_score)
      : 0;

    statements.push(
      env.DB_PAGES_FALLBACK.prepare(
        `
          INSERT OR REPLACE INTO pages_fallback (url, domain, title, description, boosted, authority)
          VALUES (?1, ?2, ?3, ?4, ?5, ?6)
        `
      ).bind(pageUrl, domain, title, description, boosted, authority)
    );
  }

  if (statements.length === 0) {
    return jsonResponse({ inserted: 0 }, 200, env);
  }

  await env.DB_PAGES_FALLBACK.batch(statements);
  return jsonResponse({ inserted: statements.length }, 200, env);
}

export default {
  async fetch(request, env) {
    const url = new URL(request.url);
    const path = url.pathname.replace(/\/+$/, "") || "/";

    // Reject browser requests from any origin other than https://fogser.aurvezly.biz.id
    if (!isAllowedBrowserOriginIfPresent(request, env)) {
      return new Response(JSON.stringify({ error: "Forbidden: origin is not allowed." }), {
        status: 403,
        headers: { "Content-Type": "application/json; charset=utf-8", Vary: "Origin" },
      });
    }

    if (request.method === "OPTIONS") {
      return new Response(null, { status: 204, headers: getCorsHeaders(env) });
    }

    if (request.method === "POST" && path === "/ingest") {
      return handleIngest(request, env);
    }

    if (request.method !== "GET") {
      return jsonResponse({ error: "Method not allowed" }, 405, env);
    }

    if (path === "/health") {
      return jsonResponse({ ok: true, service: "fogser-fallback", version: "1.0.0" }, 200, env);
    }

    if (path === "/search") {
      return handleSearch(request, env);
    }

    return jsonResponse({ error: "Not found" }, 404, env);
  },
};
