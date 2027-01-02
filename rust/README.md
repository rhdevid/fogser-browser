# Fogser Browser (Pure `tao` + `wry` Desktop Host)

Frameless native desktop browser built with **pure `tao` + `wry`** (zero `egui`/`eframe`). The entire browser UI — sidebar, tabs, address bar, custom window controls (`— □ ✕`), `fogser://newtab`, `fogser://search`, History, Bookmarks, Downloads, Extensions, and Settings — is rendered **100% from the embedded React HTML/CSS/JS production bundle (`../dist`)**.

External websites open inside a **native child `wry::WebView`** positioned seamlessly inside the React viewport slot so sites load without iframe restrictions.

## Architecture Overview

- **Frameless Windowing**: `tao::window::WindowBuilder::with_decorations(false)` with native drag (`drag_window`), double-click maximize, 8-direction edge/corner resize (`drag_resize_window`), and real `— □ ✕` controls
- **UI Engine**: `rust-embed` serves `../dist` over the `fogserapp://` custom protocol (`http://fogserapp.localhost/` on Windows)
- **External Renderer**: Native child `wry::WebView` (WebView2 on Windows, WKWebView on macOS, WebKitGTK inside `gtk::Fixed` on Linux X11 & Wayland)
- **Binary Size**: Optimized release profile (`opt-level = "z"`, `lto = true`, `strip = true`, `panic = "abort"`) producing a compact single executable (~2–4 MB)

## Directory Structure

```text
rust/
├── Cargo.toml
├── README.md
└── src/
    ├── main.rs          # Frameless tao event loop, dual-WebView lifecycle, IPC dispatch
    ├── ipc.rs           # Strongly typed IPC command & resize-direction parser
    ├── protocol.rs      # rust-embed asset server for the compiled React ../dist bundle
    └── webview_host.rs  # Cross-platform host helper (GTK3 Fixed on Linux, child view on Win/macOS)
```

## Building Locally

1. Build the React frontend bundle first (from the repository root):

```bash
npm install
npm run build
```

2. Build and launch the frameless native desktop binary:

```bash
cd rust
cargo run --release
```

## Configuring the Search Endpoints

Update the hosted Fogser web search URL (`FOGSER_WEB_SEARCH_URL`) in `rust/src/main.rs` to control which search engine opens inside the native child WebView when searching from the desktop browser:

```rust
pub const FOGSER_WEB_SEARCH_URL: &str = "https://fogser.aurvezly.biz.id";
```

And configure the optional search gateway constant at the **very bottom** of `rust/src/main.rs` (kept blank in the public repo):

```rust
// =========================================================================
// Configure your private search gateway /search endpoint URL (kept in private/):
pub const FOGSER_SEARCH_API_URL: &str = "";
// =========================================================================
```
