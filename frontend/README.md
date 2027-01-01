# Fogser Frontend (Web & Native Desktop)

The live web client (`src/`, `index.html`, `package.json`, `vite.config.ts`, `public/`) and native Rust desktop browser (`rust/`) live at the repository root so the hosted Vite preview works out of the box without custom path overrides.

## Worker Gateway Integration

- **Web Client** (`src/components/FogserSearchView.tsx`):
  - Reads `import.meta.env.VITE_FOGSER_SEARCH_API_URL` (optional) or falls back to the `FOGSER_SEARCH_API_URL` constant at the bottom of the file:
    ```ts
    const FOGSER_SEARCH_API_URL = 'https://fogser-api.verzyx.workers.dev/search';
    ```
  - Consumes three gateway endpoints derived automatically from the base URL:
    - `GET /search?q=...` — Hybrid-ranked organic results + D1 image preview payload
    - `GET /images?q=...` — Dedicated D1 `images_fts` query when opening the **Images** tab
    - `GET /ai?q=...` — **Fogser V1.0** RAG summary (Groq Llama 3.3 -> Cloudflare Workers AI fallback)
- **Rust Desktop Browser** (`rust/src/main.rs`, `rust/src/search.rs`):
  - Reads `FOGSER_SEARCH_API_URL` at the bottom of `rust/src/main.rs`.
  - Deserializes `results` cleanly and ignores additional gateway fields (`images`, `source`, `rank_score`, etc.) without breaking backwards compatibility.

## Exporting to a Standalone `frontend/` Layout (Optional)

If you want to relocate the web and Rust clients into `frontend/` for an external GitHub repository:

```bash
mkdir -p frontend
git mv index.html package.json tsconfig.json vite.config.ts public src rust frontend/
```

Then update `working-directory` in `.github/workflows/build-web.yml` to `frontend` and in `.github/workflows/build-rust.yml` to `frontend/rust`.
