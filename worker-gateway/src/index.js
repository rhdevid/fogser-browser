const DEFAULT_ALLOWED_ORIGIN = "https://fogser.aurvezly.biz.id";
const DEFAULT_LIMIT = 20;
const MAX_LIMIT = 50;
const DEFAULT_CACHE_TTL = 600;
const MAX_QUERY_LEN = 200;
const FETCH_TIMEOUT_MS = 6000;
const AI_TIMEOUT_MS = 10000;
const DEFAULT_GROQ_MODEL = "openai/gpt-oss-120b";
const DEFAULT_CF_AI_MODEL = "@cf/meta/llama-3.3-70b-instruct-fp8-fast";

const FOGSER_AI_SYSTEM_PROMPT =
  "You are Fogser AI Overview. Produce a concise, neutral, read-only summary answering the user's search query strictly from the provided search result snippets. Use short paragraphs or crisp bullet points prefixed with '- '. Do not invent facts, do not ask follow-up questions, and respond in the same language as the query.";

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
    "Access-Control-Max-Age": "86400",
    Vary: "Origin",
  };
}

function isAllowedBrowserOrigin(request, env) {
  const allowed = getAllowedOrigin(env);
  const origin = request.headers.get("Origin");
  if (origin) {
    return origin.trim().replace(/\/+$/, "") === allowed;
  }

  const referer = request.headers.get("Referer");
  if (referer) {
    try {
      return new URL(referer).origin === allowed;
    } catch {
      return false;
    }
  }

  // Strictly block requests that do not come from https://fogser.aurvezly.biz.id
  return false;
}

function jsonResponse(payload, status, env, extraHeaders = {}) {
  return new Response(JSON.stringify(payload), {
    status,
    headers: {
      "Content-Type": "application/json; charset=utf-8",
      ...getCorsHeaders(env),
      ...extraHeaders,
    },
  });
}

function forbiddenOriginResponse() {
  return new Response(
    JSON.stringify({ error: "Forbidden: origin is not allowed." }),
    {
      status: 403,
      headers: {
        "Content-Type": "application/json; charset=utf-8",
        Vary: "Origin",
      },
    }
  );
}

function clampInt(value, fallback, min, max) {
  const parsed = Number.parseInt(String(value ?? ""), 10);
  if (!Number.isFinite(parsed)) return fallback;
  return Math.min(max, Math.max(min, parsed));
}

function getCacheTtl(env) {
  return clampInt(env.CACHE_TTL_SECONDS, DEFAULT_CACHE_TTL, 30, 3600);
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

function isIngestAuthorized(request, env) {
  const expected = env.INGEST_TOKEN;
  if (!expected) return false;
  const auth = request.headers.get("Authorization") || "";
  if (!auth.startsWith("Bearer ")) return false;
  const token = auth.slice("Bearer ".length).trim();
  return timingSafeEqual(token, expected);
}

async function fetchWithTimeout(url, options, timeoutMs = FETCH_TIMEOUT_MS) {
  const controller = new AbortController();
  const id = setTimeout(() => controller.abort(), timeoutMs);
  try {
    return await fetch(url, { ...options, signal: controller.signal });
  } finally {
    clearTimeout(id);
  }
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

function normalizeTursoHttpUrl(raw) {
  const trimmed = String(raw || "").trim().replace(/\/+$/, "");
  if (!trimmed) return "";
  return trimmed.replace(/^libsql:\/\//i, "https://");
}

function parseTursoRows(data) {
  const result = data?.results?.[0]?.response?.result;
  if (!result || !Array.isArray(result.cols) || !Array.isArray(result.rows)) {
    return [];
  }
  const cols = result.cols.map((c) => c.name);
  return result.rows.map((row) => {
    const obj = {};
    for (let i = 0; i < cols.length; i += 1) {
      const cell = row[i];
      obj[cols[i]] = cell && typeof cell === "object" ? cell.value : cell;
    }
    return obj;
  });
}

async function queryTursoPages(env, rawQuery, limit, offset) {
  const dbUrl = normalizeTursoHttpUrl(env.TURSO_PAGES_URL || env.TURSO_DATABASE_URL);
  const dbToken = env.TURSO_PAGES_TOKEN || env.TURSO_AUTH_TOKEN;
  if (!dbUrl || !dbToken) return null;

  const fts = buildFtsQuery(rawQuery);
  const likeTerm = `%${rawQuery.toLowerCase()}%`;

  const sql = fts
    ? `
      SELECT p.url, p.domain, p.title, p.description, COALESCE(p.boosted, 0) AS boosted,
             COALESCE(p.authority, 0) AS authority
      FROM pages_fts f
      JOIN pages p ON p.id = f.rowid
      WHERE pages_fts MATCH ?1
      ORDER BY p.boosted DESC, bm25(pages_fts) ASC, p.authority DESC
      LIMIT ?2 OFFSET ?3
    `
    : `
      SELECT url, domain, title, description, COALESCE(boosted, 0) AS boosted,
             COALESCE(authority, 0) AS authority
      FROM pages
      WHERE LOWER(title) LIKE ?1 OR LOWER(description) LIKE ?1 OR LOWER(url) LIKE ?1
      ORDER BY boosted DESC, authority DESC
      LIMIT ?2 OFFSET ?3
    `;

  const args = fts
    ? [
        { type: "text", value: fts },
        { type: "integer", value: String(limit) },
        { type: "integer", value: String(offset) },
      ]
    : [
        { type: "text", value: likeTerm },
        { type: "integer", value: String(limit) },
        { type: "integer", value: String(offset) },
      ];

  try {
    const res = await fetchWithTimeout(`${dbUrl}/v2/pipeline`, {
      method: "POST",
      headers: {
        Authorization: `Bearer ${dbToken}`,
        "Content-Type": "application/json",
      },
      body: JSON.stringify({
        requests: [
          { type: "execute", stmt: { sql, args } },
          { type: "close" },
        ],
      }),
    });

    if (!res.ok) return null;
    const data = await res.json();
    const rows = parseTursoRows(data);
    return rows.map((row) => ({
      url: String(row.url || ""),
      domain: String(row.domain || normalizeDomain(row.url || "")),
      title: String(row.title || row.url || "Untitled"),
      description: String(row.description || ""),
      boosted: Number(row.boosted || 0) > 0,
      rank_score: Number(row.authority || 0),
    }));
  } catch {
    return null;
  }
}

async function queryFallbackWorker(env, rawQuery, limit, offset) {
  const baseUrl = String(env.FALLBACK_WORKER_URL || "").trim().replace(/\/+$/, "");
  if (!baseUrl || baseUrl.includes("YOUR_SUBDOMAIN")) return [];

  try {
    const target = `${baseUrl}/search?q=${encodeURIComponent(rawQuery)}&limit=${limit}&offset=${offset}`;
    const res = await fetchWithTimeout(target, {
      headers: { Accept: "application/json" },
    });
    if (!res.ok) return [];
    const data = await res.json();
    if (!Array.isArray(data?.results)) return [];
    return data.results.map((r) => ({
      url: String(r.url || ""),
      domain: String(r.domain || normalizeDomain(r.url || "")),
      title: String(r.title || r.url || "Untitled"),
      description: String(r.description || ""),
      boosted: Boolean(r.boosted),
      rank_score: Number(r.rank_score || 0),
    }));
  } catch {
    return [];
  }
}

async function queryD1Images(env, rawQuery, limit, offset) {
  if (!env.DB_IMAGES) return [];
  const fts = buildFtsQuery(rawQuery);
  const likeTerm = `%${rawQuery.toLowerCase()}%`;

  try {
    let stmt;
    if (fts) {
      stmt = env.DB_IMAGES.prepare(
        `
          SELECT i.image_url, i.page_url, i.domain, i.alt_text, i.title, i.width, i.height
          FROM images_fts f
          JOIN images i ON i.id = f.rowid
          WHERE images_fts MATCH ?1
          LIMIT ?2 OFFSET ?3
        `
      ).bind(fts, limit, offset);
    } else {
      stmt = env.DB_IMAGES.prepare(
        `
          SELECT image_url, page_url, domain, alt_text, title, width, height
          FROM images
          WHERE LOWER(alt_text) LIKE ?1 OR LOWER(title) LIKE ?1 OR LOWER(domain) LIKE ?1
          LIMIT ?2 OFFSET ?3
        `
      ).bind(likeTerm, limit, offset);
    }
    const { results } = await stmt.all();
    return Array.isArray(results) ? results : [];
  } catch {
    return [];
  }
}

async function runHybridSearch(env, rawQuery, limit, offset) {
  const tursoResults = await queryTursoPages(env, rawQuery, limit, offset);
  if (Array.isArray(tursoResults) && tursoResults.length > 0) {
    return { source: "turso-primary", results: tursoResults };
  }

  const fallbackResults = await queryFallbackWorker(env, rawQuery, limit, offset);
  if (fallbackResults.length > 0) {
    return { source: "d1-fallback", results: fallbackResults };
  }

  return {
    source: tursoResults !== null ? "turso-primary" : "unavailable",
    results: [],
  };
}

async function withEdgeCache(request, env, ctx, producer) {
  const cache = caches.default;
  const cacheKey = new Request(request.url, { method: "GET" });
  const ttl = getCacheTtl(env);

  try {
    const cached = await cache.match(cacheKey);
    if (cached) {
      const body = await cached.text();
      return new Response(body, {
        status: 200,
        headers: {
          "Content-Type": "application/json; charset=utf-8",
          "X-Cache": "HIT",
          "Cache-Control": `public, max-age=${ttl}`,
          ...getCorsHeaders(env),
        },
      });
    }
  } catch {
    // Proceed without cache on match failure
  }

  const payload = await producer();
  const body = JSON.stringify(payload);
  const cacheResponse = new Response(body, {
    status: 200,
    headers: {
      "Content-Type": "application/json; charset=utf-8",
      "Cache-Control": `public, max-age=${ttl}`,
    },
  });

  if (ctx && typeof ctx.waitUntil === "function") {
    ctx.waitUntil(cache.put(cacheKey, cacheResponse).catch(() => {}));
  }

  return new Response(body, {
    status: 200,
    headers: {
      "Content-Type": "application/json; charset=utf-8",
      "X-Cache": "MISS",
      "Cache-Control": `public, max-age=${ttl}`,
      ...getCorsHeaders(env),
    },
  });
}

async function handleSearch(request, env, ctx) {
  const url = new URL(request.url);
  const rawQuery = (url.searchParams.get("q") || "").trim().slice(0, MAX_QUERY_LEN);
  if (!rawQuery) {
    return jsonResponse({ error: "Missing query parameter 'q'" }, 400, env);
  }

  const defaultLimit = clampInt(env.DEFAULT_LIMIT, DEFAULT_LIMIT, 1, 50);
  const maxLimit = clampInt(env.MAX_LIMIT, MAX_LIMIT, 1, 100);
  const limit = clampInt(url.searchParams.get("limit"), defaultLimit, 1, maxLimit);
  const offset = clampInt(url.searchParams.get("offset"), 0, 0, 1000);

  return withEdgeCache(request, env, ctx, async () => {
    const [{ source, results }, images] = await Promise.all([
      runHybridSearch(env, rawQuery, limit, offset),
      queryD1Images(env, rawQuery, 8, 0),
    ]);
    return { query: rawQuery, total: results.length, source, results, images };
  });
}

async function handleImages(request, env, ctx) {
  const url = new URL(request.url);
  const rawQuery = (url.searchParams.get("q") || "").trim().slice(0, MAX_QUERY_LEN);
  if (!rawQuery) {
    return jsonResponse({ error: "Missing query parameter 'q'" }, 400, env);
  }

  const defaultLimit = clampInt(env.DEFAULT_LIMIT, DEFAULT_LIMIT, 1, 50);
  const maxLimit = clampInt(env.MAX_LIMIT, MAX_LIMIT, 1, 100);
  const limit = clampInt(url.searchParams.get("limit"), defaultLimit, 1, maxLimit);
  const offset = clampInt(url.searchParams.get("offset"), 0, 0, 1000);

  return withEdgeCache(request, env, ctx, async () => {
    const images = await queryD1Images(env, rawQuery, limit, offset);
    return { query: rawQuery, total: images.length, images };
  });
}

async function callGroq(env, userPrompt) {
  const apiKey = env.GROQ_API_KEY;
  if (!apiKey) return null;

  const model = env.GROQ_MODEL || DEFAULT_GROQ_MODEL;
  try {
    const res = await fetchWithTimeout(
      "https://api.groq.com/openai/v1/chat/completions",
      {
        method: "POST",
        headers: {
          Authorization: `Bearer ${apiKey}`,
          "Content-Type": "application/json",
        },
        body: JSON.stringify({
          model,
          temperature: 0.3,
          max_completion_tokens: 1024,
          ...(model.startsWith("openai/gpt-oss")
            ? { reasoning_effort: "low", reasoning_format: "parsed" }
            : {}),
          messages: [
            { role: "system", content: FOGSER_AI_SYSTEM_PROMPT },
            { role: "user", content: userPrompt },
          ],
        }),
      },
      AI_TIMEOUT_MS
    );

    if (!res.ok) return null;
    const data = await res.json();
    const answer = data?.choices?.[0]?.message?.content;
    if (typeof answer !== "string" || !answer.trim()) return null;
    return { answer: answer.trim(), provider: "groq", model };
  } catch {
    return null;
  }
}

async function callWorkersAI(env, userPrompt) {
  if (!env.AI || typeof env.AI.run !== "function") return null;

  const model = env.CF_AI_MODEL || DEFAULT_CF_AI_MODEL;
  try {
    const result = await env.AI.run(model, {
      messages: [
        { role: "system", content: FOGSER_AI_SYSTEM_PROMPT },
        { role: "user", content: userPrompt },
      ],
      max_tokens: 450,
      temperature: 0.3,
    });
    const answer = result?.response || result?.choices?.[0]?.message?.content;
    if (typeof answer !== "string" || !answer.trim()) return null;
    return { answer: answer.trim(), provider: "cloudflare-workers-ai", model };
  } catch {
    return null;
  }
}

async function handleAI(request, env, ctx) {
  const url = new URL(request.url);
  const rawQuery = (url.searchParams.get("q") || "").trim().slice(0, MAX_QUERY_LEN);
  if (!rawQuery) {
    return jsonResponse({ error: "Missing query parameter 'q'" }, 400, env);
  }

  return withEdgeCache(request, env, ctx, async () => {
    const { results } = await runHybridSearch(env, rawQuery, 5, 0);
    const sources = results.slice(0, 5).map((r, idx) => ({
      index: idx + 1,
      title: r.title,
      url: r.url,
      domain: r.domain,
      description: r.description,
    }));

    const contextBlock =
      sources.length > 0
        ? sources
            .map(
              (s) =>
                `[${s.index}] ${s.title} (${s.domain})\nURL: ${s.url}\nSnippet: ${s.description || "No snippet available."}`
            )
            .join("\n\n")
        : "No matching indexed documents were returned for this query.";

    const userPrompt = `Search query: "${rawQuery}"\n\nTop search results context:\n${contextBlock}\n\nProvide a concise, well-structured summary answering the query.`;

    const groqOut = await callGroq(env, userPrompt);
    const finalOut = groqOut || (await callWorkersAI(env, userPrompt));

    if (!finalOut) {
      return {
        query: rawQuery,
        assistant: "Fogser V1.0",
        provider: "unavailable",
        model: null,
        answer: "",
        sources,
      };
    }

    return {
      query: rawQuery,
      assistant: "Fogser V1.0",
      provider: finalOut.provider,
      model: finalOut.model,
      answer: finalOut.answer,
      sources,
    };
  });
}

async function handleIngest(request, env) {
  // Server-to-server route for the Go crawler (no browser Origin required, strictly Bearer token protected).
  if (!isIngestAuthorized(request, env)) {
    return jsonResponse({ error: "Unauthorized" }, 401, env);
  }
  if (!env.DB_IMAGES) {
    return jsonResponse({ error: "DB_IMAGES binding not configured" }, 500, env);
  }

  let body;
  try {
    body = await request.json();
  } catch {
    return jsonResponse({ error: "Invalid JSON payload" }, 400, env);
  }

  const items = Array.isArray(body?.images) ? body.images : Array.isArray(body) ? body : [];
  if (items.length === 0) {
    return jsonResponse({ inserted: 0 }, 200, env);
  }

  const statements = [];
  for (const item of items.slice(0, 200)) {
    const imageUrl = String(item?.image_url || "").trim();
    const pageUrl = String(item?.page_url || "").trim();
    if (!imageUrl || !/^https?:\/\//i.test(imageUrl)) continue;
    const domain = String(item?.domain || normalizeDomain(pageUrl || imageUrl));
    const altText = String(item?.alt_text || "").slice(0, 400);
    const title = String(item?.title || "").slice(0, 300);
    const width = Number.isFinite(Number(item?.width)) ? Number(item.width) : null;
    const height = Number.isFinite(Number(item?.height)) ? Number(item.height) : null;

    statements.push(
      env.DB_IMAGES.prepare(
        `
          INSERT OR REPLACE INTO images (image_url, page_url, domain, alt_text, title, width, height)
          VALUES (?1, ?2, ?3, ?4, ?5, ?6, ?7)
        `
      ).bind(imageUrl, pageUrl, domain, altText, title, width, height)
    );
  }

  if (statements.length === 0) {
    return jsonResponse({ inserted: 0 }, 200, env);
  }

  await env.DB_IMAGES.batch(statements);
  return jsonResponse({ inserted: statements.length }, 200, env);
}

export default {
  async fetch(request, env, ctx) {
    const url = new URL(request.url);
    const path = url.pathname.replace(/\/+$/, "") || "/";

    // Crawler ingest route uses Bearer token auth instead of browser Origin header.
    if (request.method === "POST" && (path === "/ingest" || path === "/ingest/images")) {
      return handleIngest(request, env);
    }

    // Strict origin check: ONLY https://fogser.aurvezly.biz.id is permitted.
    if (!isAllowedBrowserOrigin(request, env)) {
      return forbiddenOriginResponse();
    }

    if (request.method === "OPTIONS") {
      return new Response(null, { status: 204, headers: getCorsHeaders(env) });
    }

    if (request.method !== "GET") {
      return jsonResponse({ error: "Method not allowed" }, 405, env);
    }

    if (path === "/health") {
      return jsonResponse({ ok: true, service: "fogser-api", version: "1.0.0" }, 200, env);
    }
    if (path === "/search") {
      return handleSearch(request, env, ctx);
    }
    if (path === "/images") {
      return handleImages(request, env, ctx);
    }
    if (path === "/ai") {
      return handleAI(request, env, ctx);
    }

    return jsonResponse({ error: "Not found" }, 404, env);
  },
};
