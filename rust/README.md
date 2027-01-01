# Fogser Browser (Rust Desktop Client)

Native desktop browser built with **`eframe`/`egui` 0.31** and **`wry` 0.50** (WebView2 on Windows, WKWebView on macOS), connected to the Fogser Worker Gateway search API.

## Architecture Overview

- **UI Framework**: `eframe` + `egui` with Light / Dark / System modes, 7 surface tones, and 6 accent colors
- **Web Renderer**: `wry` child WebView (hidden automatically when rendering internal pages or search results)
- **Search Integration**: Asynchronous HTTP GET via `std::thread::spawn` + `reqwest::blocking` + `serde` against `FOGSER_SEARCH_API_URL`

## Directory Structure

```text
rust/
├── Cargo.toml
├── README.md
└── src/
    ├── main.rs            # Entry point & FOGSER_SEARCH_API_URL constant (bottom of file)
    ├── app.rs             # FogserApp state, tab management, and wry WebView lifecycle
    ├── models.rs          # Settings, tab, shortcut, bookmark, history, and extension structs
    ├── theme.rs           # Dual-theme palette and egui visual configuration
    ├── storage.rs         # Local JSON persistence (fogser_state.json)
    ├── utils.rs           # URL normalization, domain labels, titles, and unique IDs
    ├── search.rs          # SearchResult / SearchResponse deserializers & background HTTP worker
    └── ui/
        ├── mod.rs         # UI module declarations
        ├── sidebar.rs     # Vertical tab bar & navigation rail
        ├── toolbar.rs     # Top navigation bar, omnibox, zoom control, bookmark star
        ├── home.rs        # Greeting, live clock, search bar, and pinned shortcuts grid
        ├── search_view.rs # Google-style SERP view, category tabs, Knowledge Panel & [RHDev Verified]
        ├── pages.rs       # History, Downloads, Bookmarks, and Extensions views
        ├── settings.rs    # Settings panels (Profile, General, Appearance, Privacy, About, etc.)
        ├── help.rs        # Searchable user documentation
        └── modals.rs      # Shortcut, Bookmark, Extension, and Sign-In dialogs
```

## Running Locally

```bash
cd rust
cargo run --release
```

## Configuring the Search Gateway Endpoint

Update the constant at the **very bottom** of `rust/src/main.rs`:

```rust
// =========================================================================
// Set your Cloudflare Worker Gateway /search endpoint URL below:
pub const FOGSER_SEARCH_API_URL: &str = "https://fogser-api.verzyx.workers.dev/search";
// =========================================================================
```
