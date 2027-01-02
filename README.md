# Fogser

Fogser is a minimalist, privacy-first search engine and desktop web browser.

- **Web App (`src/`)**: Clean, standalone search interface (`google.com`-style) with zero sidebar or browser chrome — built with React, TypeScript, Vite, and Tailwind CSS.
- **Desktop Browser (`rust/`)**: Frameless native desktop browser built with **pure `tao` + `wry`** (zero `egui`/`eframe`). Renders the full Fogser browser shell — vertical sidebar, tab bar, address bar, bookmarks, history, downloads, extensions, settings, split view, and native `— □ ✕` window controls — directly from the embedded HTML/CSS/JS bundle. External websites open inside a native child `wry::WebView`.

## Repository Structure

```text
fogser/
├── .github/workflows/
│   ├── build-web.yml      # Type-check and build standalone web search app
│   └── build-rust.yml     # Build frameless tao + wry desktop binaries (Win/macOS/Linux)
├── src/                   # Standalone web search UI & desktop browser shell
├── public/                # Static icons and public assets
└── rust/                  # Pure tao + wry frameless native desktop host
    ├── Cargo.toml
    └── src/
        ├── main.rs        # Event loop, dual-WebView lifecycle, IPC dispatch
        ├── ipc.rs         # Window & viewport command parser
        ├── protocol.rs    # Embedded dist/ asset server (rust-embed)
        └── webview_host.rs
```

> **Private Infrastructure**: Backend search services, crawlers, database schemas, and secrets are intentionally excluded via `.gitignore` (`private/`) and are never committed to this public repository.

## Development

### Web Search App

```bash
npm install
npm run dev
```

Build for production:

```bash
npm run lint
npm run build
```

Configure a custom search endpoint via `.env`:

```env
VITE_FOGSER_SEARCH_API_URL="https://your-search-endpoint.example/search"
```

### Desktop Browser (Rust `tao` + `wry`)

1. Build the frontend bundle first so `rust-embed` can bake it into the binary:

```bash
npm run build
```

2. Build and run the frameless native desktop browser:

```bash
cd rust
cargo run --release
```

## License

See [LICENSE](./LICENSE) for details.
