// =============================================================================
// Fogser Worker Gateway (Cloudflare Account 1)
//
// Endpoints:
//   GET  /health         — Service health check
//   GET  /search?q=...   — Hybrid-ranked parallel search (Turso + D1 Fallback + 10m Cache)
//   GET  /images?q=...   — Image search backed by D1 Account 1 images_fts (10m Cache)
//   GET  /ai?q=...       — Fogser V1.0 RAG Assistant (Groq Llama 3.3 -> CF Workers AI fallback)
//   POST /ingest-images  — Protected batch image upsert (Bearer INGEST_TOKEN)
//   POST /ingest/images  — Route alias for /ingest-images
// =============================================================================

const MAX_QUERY_LEN = 200;
const MAX_IMAGE_BATCH = 200;
const UPSTREAM_TIMEOUT_MS = 4500;
const AI_TIMEOUT_MS = 9000;
const DEFAULT_CACHE_TTL = 600; // 10 minutes
const DEFAULT_GROQ_MODEL = "llama-3.3-70b-versatile";
const DEFAULT_CF_AI_MODEL = "@cf/meta/llama-3.3-70b-instruct-fp8-fast";

const FOGSER_AI_SYSTEM_PROMPT =
  "You are Fogser V1.0, the official AI assistant of the Fogser search engine created by RHDev. " +
  "Answer accurately, clearly, and concisely using only the provided search context. " +
  "Reply in the same language as the user's question. " +
  "Cite sources inline using bracketed numbers like [1] when referencing results, " +
  "and state honestly if the context does not contain enough information.";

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

function getCacheTtl(env) {
  return clampInt(env.CACHE_TTL_SECONDS, DEFAULT_CACHE_TTL, 30, 3600);
}

function tokenizeQuery(rawQuery) {
  return rawQuery
    .toLowerCase()
    .replace(/["'^*()[\]{}:~+\-]/g, " ")
    .split(/\s+/)
    .map((t) => t.trim())
    .filter((t) => t.length >= 1)
    .slice(0, 10);
}

function buildFtsQuery(rawQuery) {
  const tokens = tokenizeQuery(rawQuery);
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

function normalizeUrlKey(rawUrl) {
  try {
    const u = new URL(rawUrl);
    u.hash = "";
    const host = u.hostname.replace(/^www\./i, "").toLowerCase();
    const p = u.pathname.replace(/\/+$/, "") || "/";
    return `${host}${p}${u.search}`;
  } catch {
    return String(rawUrl || "").toLowerCase();
  }
}

async function fetchWithTimeout(url, options = {}, timeoutMs = UPSTREAM_TIMEOUT_MS) {
  const controller = new AbortController();
  const timer = setTimeout(() => controller.abort(), timeoutMs);
  try {
    return await fetch(url, { ...options, signal: controller.signal });
  } finally {
    clearTimeout(timer);
  }
}

function tursoHttpBase(rawUrl) {
  return String(rawUrl || "")
    .trim()
    .replace(/^libsql:\/\//i, "https://")
    .replace(/\/+$/, "");
}

function cellToValue(cell) {
  if (!cell || cell.type === "null") return null;
  if (cell.type === "integer" || cell.type === "float") return Number(cell.value);
  return cell.value ?? "";
}

/**
 * Computes the hybrid ranking score combining domain authority and BM25 relevance:
 *   score = (priority_score * 0.7) + (abs(bm25_score) * 100) + exactTitleBonus
 */
function computeHybridScore(item, rawQuery, tokens) {
  const priorityScore = Number(item.priority_score ?? item.priority ?? 100);
  const bm25Abs = Math.abs(Number(item.bm25_score ?? 0));
  const titleLower = String(item.title || "").toLowerCase();
  const queryLower = rawQuery.trim().toLowerCase();

  let titleBonus = 0;
  if (queryLower && titleLower.includes(queryLower)) {
    titleBonus += 1500;
  } else if (tokens.length > 0 && tokens.every((t) => titleLower.includes(t))) {
    titleBonus += 500;
  }

  return Number((priorityScore * 0.7 + bm25Abs * 100 + titleBonus).toFixed(2));
}

async function queryTursoPages(env, ftsQuery, rawQuery, limit, offset) {
  const dbUrl = env.TURSO_PAGES_URL || env.TURSO_DATABASE_URL;
  const dbToken = env.TURSO_PAGES_TOKEN || env.TURSO_AUTH_TOKEN;
  if (!dbUrl || !dbToken) {
    return { ok: false, results: [], error: "Turso secrets not configured" };
  }

  const endpoint = `${tursoHttpBase(dbUrl)}/v2/pipeline`;
  const likePattern = `%${rawQuery.trim().toLowerCase()}%`;

  const sql = ftsQuery
    ? `
      SELECT p.url, p.domain, p.title, p.description, p.keywords, p.h1,
             p.boosted, p.priority_score, bm25(pages_fts) AS bm25_score
      FROM pages_fts f
      JOIN pages p ON p.id = f.rowid
      WHERE pages_fts MATCH ?
      ORDER BY p.boosted DESC, p.priority_score DESC, bm25(pages_fts) ASC
      LIMIT ? OFFSET ?
    `
    : `
      SELECT url, domain, title, description, keywords, h1,
             boosted, priority_score, 0.0 AS bm25_score
      FROM pages
      WHERE lower(title) LIKE ? OR lower(description) LIKE ? OR lower(domain) LIKE ?
      ORDER BY boosted DESC, priority_score DESC, updated_at DESC
      LIMIT ? OFFSET ?
    `;

  const args = ftsQuery
    ? [
        { type: "text", value: ftsQuery },
        { type: "integer", value: String(limit) },
        { type: "integer", value: String(offset) },
      ]
    : [
        { type: "text", value: likePattern },
        { type: "text", value: likePattern },
        { type: "text", value: likePattern },
        { type: "integer", value: String(limit) },
        { type: "integer", value: String(offset) },
      ];

  const payload = {
    requests: [
      { type: "execute", stmt: { sql, args } },
      { type: "close" },
    ],
  };

  try {
    const res = await fetchWithTimeout(endpoint, {
      method: "POST",
      headers: {
        Authorization: `Bearer ${dbToken}`,
        "Content-Type": "application/json",
      },
      body: JSON.stringify(payload),
    });

    if (!res.ok) {
      return { ok: false, results: [], error: `Turso HTTP ${res.status}` };
    }

    const data = await res.json();
    const firstResult = data?.results?.[0];
    if (!firstResult || firstResult.type === "error") {
      return {
        ok: false,
        results: [],
        error: firstResult?.error?.message || "Turso query error",
      };
    }

    const rows = firstResult.response?.result?.rows || [];
    const cols = (firstResult.response?.result?.cols || []).map((c) => c.name);
    const items = rows
      .map((row) => {
        const obj = {};
        for (let i = 0; i < cols.length; i += 1) {
          obj[cols[i]] = cellToValue(row[i]);
        }
        return {
          url: String(obj.url || ""),
          domain: extractDomain(String(obj.url || ""), String(obj.domain || "")),
          title: String(obj.title || obj.url || ""),
          description: String(obj.description || ""),
          keywords: String(obj.keywords || ""),
          h1: String(obj.h1 || ""),
          boosted: Boolean(Number(obj.boosted) === 1 || obj.boosted === true),
          priority_score: Number(obj.priority_score ?? obj.priority ?? 100),
          bm25_score: Number(obj.bm25_score ?? 0),
        };
      })
      .filter((item) => sanitizeHttpUrl(item.url));

    return { ok: true, results: items };
  } catch (err) {
    return {
      ok: false,
      results: [],
      error: err instanceof Error ? err.message : "Turso request failed",
    };
  }
}

async function queryFallbackPages(env, rawQuery, limit, offset) {
  const baseUrl = String(env.FALLBACK_WORKER_URL || "").trim().replace(/\/+$/, "");
  if (!baseUrl || baseUrl.includes("YOUR_SUBDOMAIN")) {
    return { ok: false, results: [] };
  }

  const target = `${baseUrl}/search?q=${encodeURIComponent(rawQuery)}&limit=${limit}&offset=${offset}`;
  try {
    const res = await fetchWithTimeout(target, {
      headers: { Accept: "application/json" },
    });
    if (!res.ok) return { ok: false, results: [] };
    const data = await res.json();
    const list = Array.isArray(data?.results) ? data.results : [];
    const mapped = list
      .filter((item) => sanitizeHttpUrl(item?.url))
      .map((item) => ({
        url: String(item.url),
        domain: extractDomain(String(item.url), String(item.domain || "")),
        title: String(item.title || item.url),
        description: String(item.description || ""),
        keywords: String(item.keywords || ""),
        h1: String(item.h1 || ""),
        boosted: Boolean(item.boosted),
        priority_score: Number(item.priority_score ?? item.priority ?? 100),
        bm25_score: Number(item.bm25_score ?? 0),
      }));
    return { ok: true, results: mapped };
  } catch {
    return { ok: false, results: [] };
  }
}

async function queryD1Images(env, ftsQuery, rawQuery, limit, offset) {
  if (!env.DB_IMAGES) return [];
  try {
    let stmt;
    if (ftsQuery) {
      stmt = env.DB_IMAGES.prepare(
        `
        SELECT i.image_url, i.page_url, i.domain, i.alt_text, i.title, i.width, i.height
        FROM images_fts f
        JOIN images i ON i.id = f.rowid
        WHERE images_fts MATCH ?
        ORDER BY bm25(images_fts) ASC, i.updated_at DESC
        LIMIT ? OFFSET ?
      `
      ).bind(ftsQuery, limit, offset);
    } else {
      const like = `%${rawQuery.trim().toLowerCase()}%`;
      stmt = env.DB_IMAGES.prepare(
        `
        SELECT image_url, page_url, domain, alt_text, title, width, height
        FROM images
        WHERE lower(alt_text) LIKE ? OR lower(title) LIKE ? OR lower(domain) LIKE ?
        ORDER BY updated_at DESC
        LIMIT ? OFFSET ?
      `
      ).bind(like, like, like, limit, offset);
    }

    const { results } = await stmt.all();
    return (results || [])
      .filter((row) => sanitizeHttpUrl(row.image_url) && sanitizeHttpUrl(row.page_url))
      .map((row) => ({
        image_url: String(row.image_url),
        page_url: String(row.page_url),
        domain: extractDomain(String(row.page_url), String(row.domain || "")),
        alt_text: String(row.alt_text || ""),
        title: String(row.title || row.alt_text || ""),
        width: Number(row.width || 0),
        height: Number(row.height || 0),
      }));
  } catch {
    return [];
  }
}

function mergeAndRank(primary, fallback, rawQuery, limit) {
  const tokens = tokenizeQuery(rawQuery);
  const seen = new Set();
  const merged = [];

  for (const item of [...primary, ...fallback]) {
    const key = normalizeUrlKey(item.url);
    if (!key || seen.has(key)) continue;
    seen.add(key);
    merged.push({
      ...item,
      rank_score: computeHybridScore(item, rawQuery, tokens),
    });
  }

  merged.sort((a, b) => {
    if (b.rank_score !== a.rank_score) return b.rank_score - a.rank_score;
    if (a.boosted !== b.boosted) return a.boosted ? -1 : 1;
    return 0;
  });

  return merged.slice(0, limit);
}

async function runHybridSearch(env, rawQuery, limit, offset) {
  const ftsQuery = buildFtsQuery(rawQuery);
  const [tursoRes, fallbackRes, images] = await Promise.all([
    queryTursoPages(env, ftsQuery, rawQuery, limit, offset),
    queryFallbackPages(env, rawQuery, limit, offset),
    queryD1Images(env, ftsQuery, rawQuery, Math.min(limit, 18), 0),
  ]);

  let source = "none";
  if (tursoRes.ok && tursoRes.results.length > 0 && fallbackRes.ok && fallbackRes.results.length > 0) {
    source = "turso+fallback";
  } else if (tursoRes.ok) {
    source = "turso";
  } else if (fallbackRes.ok) {
    source = "fallback";
  }

  const results = mergeAndRank(tursoRes.results, fallbackRes.results, rawQuery, limit);
  return { source, results, images };
}

async function withEdgeCache(request, env, ctx, producer) {
  const cache = caches.default;
  const cacheKey = new Request(request.url, { method: "GET" });
  const ttl = getCacheTtl(env);

  const cached = await cache.match(cacheKey);
  if (cached) {
    const headers = new Headers(cached.headers);
    const cors = corsHeaders(env);
    for (const [k, v] of Object.entries(cors)) headers.set(k, v);
    headers.set("X-Fogser-Cache", "HIT");
    return new Response(cached.body, { status: cached.status, headers });
  }

  const data = await producer();
  const response = jsonResponse(data, 200, env, {
    "Cache-Control": `public, max-age=${ttl}`,
    "X-Fogser-Cache": "MISS",
  });

  if (ctx && typeof ctx.waitUntil === "function") {
    ctx.waitUntil(cache.put(cacheKey, response.clone()));
  }
  return response;
}

async function handleSearch(request, env, ctx) {
  const url = new URL(request.url);
  const rawQuery = (url.searchParams.get("q") || "").trim().slice(0, MAX_QUERY_LEN);
  if (!rawQuery) {
    return jsonResponse(
      { query: "", source: "none", total: 0, results: [], images: [] },
      200,
      env
    );
  }

  const defaultLimit = clampInt(env.DEFAULT_LIMIT, 20, 1, 50);
  const maxLimit = clampInt(env.MAX_LIMIT, 50, 1, 100);
  const limit = clampInt(url.searchParams.get("limit"), defaultLimit, 1, maxLimit);
  const offset = clampInt(url.searchParams.get("offset"), 0, 0, 500);

  return withEdgeCache(request, env, ctx, async () => {
    const { source, results, images } = await runHybridSearch(env, rawQuery, limit, offset);
    return {
      query: rawQuery,
      source,
      total: results.length,
      results,
      images,
    };
  });
}

async function handleImages(request, env, ctx) {
  const url = new URL(request.url);
  const rawQuery = (url.searchParams.get("q") || "").trim().slice(0, MAX_QUERY_LEN);
  if (!rawQuery) {
    return jsonResponse({ query: "", total: 0, images: [] }, 200, env);
  }

  const limit = clampInt(url.searchParams.get("limit"), 24, 1, 60);
  const offset = clampInt(url.searchParams.get("offset"), 0, 0, 500);
  const ftsQuery = buildFtsQuery(rawQuery);

  return withEdgeCache(request, env, ctx, async () => {
    const images = await queryD1Images(env, ftsQuery, rawQuery, limit, offset);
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
          max_tokens: 450,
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

    // Primary: Groq Llama 3.3 70B. Automatic fallback: Cloudflare Workers AI.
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
        error: "AI providers are currently unavailable. Please configure GROQ_API_KEY or Workers AI.",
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

async function handleIngestImages(request, env) {
  if (!isAuthorized(request, env)) {
    return jsonResponse({ error: "Unauthorized" }, 401, env);
  }
  if (!env.DB_IMAGES) {
    return jsonResponse({ error: "DB_IMAGES binding not configured" }, 500, env);
  }

  let body;
  try {
    body = await request.json();
  } catch {
    return jsonResponse({ error: "Invalid JSON body" }, 400, env);
  }

  const incoming = Array.isArray(body?.images) ? body.images : [];
  if (incoming.length === 0) {
    return jsonResponse({ inserted: 0, skipped: 0 }, 200, env);
  }

  const batchItems = incoming.slice(0, MAX_IMAGE_BATCH);
  const statements = [];
  let skipped = 0;

  for (const item of batchItems) {
    const imageUrl = sanitizeHttpUrl(item?.image_url);
    const pageUrl = sanitizeHttpUrl(item?.page_url);
    const altText = String(item?.alt_text || "").trim().slice(0, 500);

    // Reject records without valid URLs or alt descriptions.
    if (!imageUrl || !pageUrl || altText.length < 3) {
      skipped += 1;
      continue;
    }

    const domain = extractDomain(pageUrl, item?.domain);
    const title = String(item?.title || "").trim().slice(0, 300);
    const width = clampInt(item?.width, 0, 0, 20000);
    const height = clampInt(item?.height, 0, 0, 20000);

    statements.push(
      env.DB_IMAGES.prepare(
        `
        INSERT INTO images (image_url, page_url, domain, alt_text, title, width, height, updated_at)
        VALUES (?, ?, ?, ?, ?, ?, ?, datetime('now'))
        ON CONFLICT(image_url) DO UPDATE SET
          page_url = excluded.page_url,
          domain = excluded.domain,
          alt_text = excluded.alt_text,
          title = CASE WHEN excluded.title != '' THEN excluded.title ELSE images.title END,
          width = CASE WHEN excluded.width > 0 THEN excluded.width ELSE images.width END,
          height = CASE WHEN excluded.height > 0 THEN excluded.height ELSE images.height END,
          updated_at = datetime('now')
      `
      ).bind(imageUrl, pageUrl, domain, altText, title, width, height)
    );
  }

  if (statements.length === 0) {
    return jsonResponse({ inserted: 0, skipped }, 200, env);
  }

  try {
    await env.DB_IMAGES.batch(statements);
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
  async fetch(request, env, ctx) {
    if (request.method === "OPTIONS") {
      return new Response(null, { status: 204, headers: corsHeaders(env) });
    }

    const url = new URL(request.url);
    const path = url.pathname.replace(/\/+$/, "") || "/";

    if (request.method === "GET" && (path === "/" || path === "/health")) {
      return jsonResponse(
        { status: "ok", service: "fogser-worker-gateway", version: "1.0" },
        200,
        env
      );
    }

    if (request.method === "GET" && path === "/search") {
      return handleSearch(request, env, ctx);
    }

    if (request.method === "GET" && path === "/images") {
      return handleImages(request, env, ctx);
    }

    if (request.method === "GET" && path === "/ai") {
      return handleAI(request, env, ctx);
    }

    if (request.method === "POST" && (path === "/ingest-images" || path === "/ingest/images")) {
      return handleIngestImages(request, env);
    }

    return jsonResponse({ error: "Not found" }, 404, env);
  },
};
