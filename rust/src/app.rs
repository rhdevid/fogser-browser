use std::sync::mpsc::{self, Receiver, Sender};
use std::time::{Duration, Instant};

use chrono::Local;
use eframe::egui::{self, CornerRadius, Frame, Margin, Rect, RichText, Stroke, Vec2};
use wry::dpi::{LogicalPosition, LogicalSize};
use wry::{Rect as WryRect, WebView, WebViewBuilder};

use crate::fonts::{install_fonts, load_fogser_logo_texture};
use crate::models::{BrowserTab, HistoryEntry, PersistedState};
use crate::search::{spawn_search_request, SearchMessage, SearchResult};
use crate::storage::{load_state, save_state};
use crate::theme::{apply_visuals, Palette};
use crate::ui;
use crate::utils::{
    domain_label, extract_search_query, is_external_url, is_internal_url, is_search_url,
    title_for_url, unique_id,
};

pub struct FogserApp {
    pub state: PersistedState,
    pub tabs: Vec<BrowserTab>,
    pub active_tab_id: u64,
    pub next_tab_id: u64,

    pub address_draft: String,
    pub home_search_draft: String,
    pub history_filter: String,
    pub bookmarks_filter: String,
    pub bookmarks_folder: String,
    pub downloads_filter: String,
    pub extensions_filter: String,
    pub settings_search: String,
    pub settings_tab: crate::models::SettingsTab,
    pub help_search: String,

    // Embedded wry child WebView for rendering external websites.
    pub webview: Option<WebView>,
    pub webview_last_url: String,
    pub webview_last_bounds: Option<Rect>,
    pub webview_visible: bool,

    // Asynchronous Fogser Search API state.
    search_tx: Sender<SearchMessage>,
    search_rx: Receiver<SearchMessage>,
    pub search_loading: bool,
    pub search_query_active: String,
    pub search_bar_draft: String,
    pub search_tab: usize,
    pub search_elapsed_ms: Option<u128>,
    pub search_results: Vec<SearchResult>,
    pub search_error: Option<String>,

    // State modal
    pub add_shortcut_open: bool,
    pub shortcut_name_draft: String,
    pub shortcut_url_draft: String,

    pub add_bookmark_open: bool,
    pub bookmark_title_draft: String,
    pub bookmark_url_draft: String,
    pub bookmark_folder_draft: String,

    pub add_extension_open: bool,
    pub ext_name_draft: String,
    pub ext_version_draft: String,
    pub ext_desc_draft: String,

    pub auth_modal_open: bool,
    pub auth_provider: String,
    pub auth_name_draft: String,
    pub auth_email_draft: String,
    pub auth_password_draft: String,

    pub toast: Option<(String, Instant)>,
    pub last_viewport_rect: Option<Rect>,
    pub logo_tex: Option<egui::TextureHandle>,
}

impl FogserApp {
    pub fn new(cc: &eframe::CreationContext<'_>) -> Self {
        install_fonts(&cc.egui_ctx);
        let logo_tex = load_fogser_logo_texture(&cc.egui_ctx);
        let state = load_state();
        let initial_tab = BrowserTab::new(1, "fogser://newtab", state.settings.default_zoom);
        let (search_tx, search_rx) = mpsc::channel();

        // Initialize embedded wry child WebView (hidden while internal pages are active).
        // Windows (WebView2) and macOS (WKWebView) support build_as_child directly.
        #[cfg(any(target_os = "windows", target_os = "macos"))]
        let webview = WebViewBuilder::new()
            .with_url("about:blank")
            .with_visible(false)
            .with_bounds(WryRect {
                position: LogicalPosition::new(220.0, 52.0).into(),
                size: LogicalSize::new(800.0, 600.0).into(),
            })
            .build_as_child(cc)
            .ok();

        #[cfg(not(any(target_os = "windows", target_os = "macos")))]
        let webview: Option<WebView> = {
            let _ = cc;
            None
        };

        Self {
            state,
            tabs: vec![initial_tab],
            active_tab_id: 1,
            next_tab_id: 2,
            address_draft: "fogser://newtab".into(),
            home_search_draft: String::new(),
            history_filter: String::new(),
            bookmarks_filter: String::new(),
            bookmarks_folder: "All".into(),
            downloads_filter: String::new(),
            extensions_filter: String::new(),
            settings_search: String::new(),
            settings_tab: crate::models::SettingsTab::Profile,
            help_search: String::new(),
            webview,
            webview_last_url: String::new(),
            webview_last_bounds: None,
            webview_visible: false,
            search_tx,
            search_rx,
            search_loading: false,
            search_query_active: String::new(),
            search_bar_draft: String::new(),
            search_tab: 0,
            search_elapsed_ms: None,
            search_results: Vec::new(),
            search_error: None,
            add_shortcut_open: false,
            shortcut_name_draft: String::new(),
            shortcut_url_draft: String::new(),
            add_bookmark_open: false,
            bookmark_title_draft: String::new(),
            bookmark_url_draft: String::new(),
            bookmark_folder_draft: "Bookmarks Bar".into(),
            add_extension_open: false,
            ext_name_draft: String::new(),
            ext_version_draft: "1.0.0".into(),
            ext_desc_draft: String::new(),
            auth_modal_open: false,
            auth_provider: "email".into(),
            auth_name_draft: String::new(),
            auth_email_draft: String::new(),
            auth_password_draft: String::new(),
            toast: None,
            last_viewport_rect: None,
            logo_tex,
        }
    }

    pub fn persist(&self) {
        save_state(&self.state);
    }

    pub fn notify(&mut self, msg: impl Into<String>) {
        self.toast = Some((msg.into(), Instant::now()));
    }

    pub fn active_tab_index(&self) -> usize {
        self.tabs
            .iter()
            .position(|t| t.id == self.active_tab_id)
            .unwrap_or(0)
    }

    pub fn active_tab(&self) -> &BrowserTab {
        &self.tabs[self.active_tab_index()]
    }

    pub fn set_webview_visible(&mut self, visible: bool) {
        if let Some(wv) = &self.webview {
            if self.webview_visible != visible {
                let _ = wv.set_visible(visible);
                self.webview_visible = visible;
            }
        } else {
            self.webview_visible = visible;
        }
    }

    pub fn sync_webview_bounds(&mut self, rect: Rect) {
        if self.webview_last_bounds == Some(rect) {
            return;
        }
        self.webview_last_bounds = Some(rect);
        if let Some(wv) = &self.webview {
            let _ = wv.set_bounds(WryRect {
                position: LogicalPosition::new(rect.min.x as f64, rect.min.y as f64).into(),
                size: LogicalSize::new(rect.width().max(1.0) as f64, rect.height().max(1.0) as f64)
                    .into(),
            });
        }
    }

    pub fn open_url_in_webview(&mut self, url: &str) {
        let target = if self.state.settings.https_only_mode && url.starts_with("http://") {
            url.replacen("http://", "https://", 1)
        } else {
            url.to_string()
        };

        self.set_tab_url(&target);
        if let Some(wv) = &self.webview {
            if self.webview_last_url != target {
                let _ = wv.load_url(&target);
                self.webview_last_url = target.clone();
            }
            if let Some(rect) = self.last_viewport_rect {
                let _ = wv.set_bounds(WryRect {
                    position: LogicalPosition::new(rect.min.x as f64, rect.min.y as f64).into(),
                    size: LogicalSize::new(
                        rect.width().max(1.0) as f64,
                        rect.height().max(1.0) as f64,
                    )
                    .into(),
                });
            }
            let _ = wv.set_visible(true);
            self.webview_visible = true;
        } else {
            self.notify("Child WebView is enabled on Windows and macOS desktop builds (wry)");
        }
    }

    pub fn set_tab_url(&mut self, next_url: &str) {
        let idx = self.active_tab_index();
        let tab = &mut self.tabs[idx];
        tab.history.truncate(tab.history_index + 1);
        tab.history.push(next_url.to_string());
        tab.history_index = tab.history.len() - 1;
        tab.url = next_url.to_string();
        tab.title = title_for_url(next_url);

        self.address_draft = if self.state.settings.show_full_url {
            next_url.to_string()
        } else {
            domain_label(next_url)
        };

        // Record history only for external websites or non-empty Fogser Search queries.
        let is_real_search = is_search_url(next_url) && !extract_search_query(next_url).trim().is_empty();
        if !is_internal_url(next_url) || is_real_search {
            let entry = HistoryEntry {
                id: unique_id("hist"),
                title: title_for_url(next_url),
                url: next_url.to_string(),
                timestamp: Local::now().format("%I:%M %p · %a, %b %d").to_string(),
            };
            self.state.history.insert(0, entry);
            self.state.history.truncate(120);
            self.persist();
        }
    }

    pub fn navigate_input(&mut self, raw_input: &str, ctx: &egui::Context) {
        let trimmed = raw_input.trim();
        if trimmed.is_empty() {
            return;
        }

        let lower = trimmed.to_ascii_lowercase();
        if lower.starts_with("fogser://") {
            self.set_webview_visible(false);
            if is_search_url(&lower) {
                let q = extract_search_query(trimmed);
                if !q.is_empty() {
                    self.start_fogser_search(q, ctx);
                } else {
                    self.set_tab_url("fogser://search");
                }
            } else {
                self.set_tab_url(&lower);
            }
            return;
        }

        if is_external_url(trimmed) {
            self.open_url_in_webview(trimmed);
            return;
        }

        // Keywords without http://, https://, or fogser:// route directly to Fogser Search API.
        self.start_fogser_search(trimmed.to_string(), ctx);
    }

    pub fn start_fogser_search(&mut self, query: String, ctx: &egui::Context) {
        // Hide embedded wry child WebView while showing search results.
        self.set_webview_visible(false);

        let encoded = urlencoding::encode(&query).into_owned();
        let search_page_url = format!("fogser://search?q={encoded}");
        self.set_tab_url(&search_page_url);

        self.search_loading = true;
        self.search_query_active = query.clone();
        self.search_bar_draft = query.clone();
        self.search_tab = 0;
        self.search_elapsed_ms = None;
        self.search_results.clear();
        self.search_error = None;

        spawn_search_request(query, encoded, self.search_tx.clone(), ctx.clone());
    }

    fn poll_search_channel(&mut self) {
        while let Ok(msg) = self.search_rx.try_recv() {
            match msg {
                SearchMessage::Finished {
                    query,
                    results,
                    elapsed_ms,
                } => {
                    if query == self.search_query_active {
                        self.search_loading = false;
                        self.search_elapsed_ms = Some(elapsed_ms);
                        match results {
                            Ok(items) => {
                                self.search_results = items;
                                self.search_error = None;
                            }
                            Err(err) => {
                                self.search_results.clear();
                                self.search_error = Some(err);
                            }
                        }
                    }
                }
            }
        }
    }

    pub fn new_tab(&mut self, url: &str) {
        let id = self.next_tab_id;
        self.next_tab_id += 1;
        let tab = BrowserTab::new(id, url, self.state.settings.default_zoom);
        self.tabs.push(tab);
        self.active_tab_id = id;
        self.address_draft = url.to_string();
        if is_internal_url(url) {
            self.set_webview_visible(false);
        } else {
            self.open_url_in_webview(url);
        }
    }

    pub fn close_tab(&mut self, id: u64) {
        if self.tabs.len() <= 1 {
            let reset = BrowserTab::new(
                self.next_tab_id,
                "fogser://newtab",
                self.state.settings.default_zoom,
            );
            self.next_tab_id += 1;
            self.active_tab_id = reset.id;
            self.tabs = vec![reset];
            self.set_webview_visible(false);
            self.address_draft = "fogser://newtab".into();
            return;
        }
        if let Some(pos) = self.tabs.iter().position(|t| t.id == id) {
            self.tabs.remove(pos);
            if self.active_tab_id == id {
                let next_idx = pos.saturating_sub(1);
                let next_url = self.tabs[next_idx].url.clone();
                self.active_tab_id = self.tabs[next_idx].id;
                self.address_draft = next_url.clone();
                self.set_webview_visible(!is_internal_url(&next_url));
            }
        }
    }

    fn any_modal_open(&self) -> bool {
        self.add_shortcut_open
            || self.add_bookmark_open
            || self.add_extension_open
            || self.auth_modal_open
    }
}

impl eframe::App for FogserApp {
    fn update(&mut self, ctx: &egui::Context, _frame: &mut eframe::Frame) {
        self.poll_search_channel();

        if ctx.input(|i| i.modifiers.command && i.key_pressed(egui::Key::T)) {
            self.new_tab("fogser://newtab");
        }
        if ctx.input(|i| i.modifiers.command && i.key_pressed(egui::Key::W)) {
            let id = self.active_tab_id;
            self.close_tab(id);
        }
        if ctx.input(|i| i.modifiers.command && i.key_pressed(egui::Key::L)) {
            ctx.memory_mut(|m| m.request_focus(egui::Id::new("fogser_omnibox")));
        }
        if ctx.input(|i| i.modifiers.command && i.key_pressed(egui::Key::R)) {
            let current = self.active_tab().url.clone();
            if is_internal_url(&current) {
                if is_search_url(&current) {
                    let q = extract_search_query(&current);
                    if !q.is_empty() {
                        self.start_fogser_search(q, ctx);
                    }
                }
            } else {
                self.open_url_in_webview(&current);
            }
        }

        let system_dark = ctx.system_theme() != Some(egui::Theme::Light);
        let p = Palette::from_settings(&self.state.settings, system_dark);
        apply_visuals(ctx, &self.state.settings, &p);

        ui::sidebar::render(self, ctx, &p);
        ui::toolbar::render(self, ctx, &p);

        let modal_open = self.any_modal_open();
        let active_url = self.active_tab().url.clone();

        egui::CentralPanel::default()
            .frame(Frame::new().fill(p.viewport).inner_margin(Margin::same(0)))
            .show(ctx, |ui_area| {
                let viewport_rect = ui_area.max_rect();
                self.last_viewport_rect = Some(viewport_rect);

                if !is_internal_url(&active_url) && !modal_open {
                    self.sync_webview_bounds(viewport_rect);
                    self.set_webview_visible(true);
                    if self.webview.is_none() {
                        ui_area.vertical_centered(|ui_area| {
                            ui_area.add_space(120.0);
                            ui_area.label(
                                RichText::new(format!("Opening: {active_url}"))
                                    .size(16.0)
                                    .strong()
                                    .color(p.text_primary),
                            );
                            ui_area.add_space(6.0);
                            ui_area.label(
                                RichText::new("Embedded wry child WebView is active on Windows (WebView2) and macOS (WKWebView) desktop builds.")
                                    .size(12.5)
                                    .color(p.text_muted),
                            );
                        });
                    }
                    return;
                }

                self.set_webview_visible(false);

                if is_search_url(&active_url) {
                    ui::search_view::render(self, ui_area, ctx, &p);
                } else {
                    match active_url.as_str() {
                        "fogser://newtab" | "fogser://home" => {
                            ui::home::render(self, ui_area, ctx, &p)
                        }
                        "fogser://history" => ui::pages::render_history(self, ui_area, ctx, &p),
                        "fogser://downloads" => ui::pages::render_downloads(self, ui_area, &p),
                        "fogser://bookmarks" => {
                            ui::pages::render_bookmarks(self, ui_area, ctx, &p)
                        }
                        "fogser://extensions" => ui::pages::render_extensions(self, ui_area, &p),
                        "fogser://settings" => ui::settings::render(self, ui_area, &p),
                        "fogser://help" => ui::help::render(self, ui_area, &p),
                        _ => ui::home::render(self, ui_area, ctx, &p),
                    }
                }
            });

        ui::modals::render(self, ctx, &p);

        if let Some((msg, shown_at)) = &self.toast {
            if shown_at.elapsed() < Duration::from_millis(2400) {
                egui::Area::new(egui::Id::new("fogser_toast"))
                    .anchor(egui::Align2::CENTER_BOTTOM, Vec2::new(0.0, -24.0))
                    .show(ctx, |ui_area| {
                        Frame::new()
                            .fill(p.surface)
                            .stroke(Stroke::new(1.0, p.border_strong))
                            .corner_radius(CornerRadius::same(8))
                            .inner_margin(Margin::symmetric(14, 8))
                            .show(ui_area, |ui_area| {
                                ui_area.label(RichText::new(msg).size(12.0).color(p.text_primary));
                            });
                    });
                ctx.request_repaint_after(Duration::from_millis(250));
            } else {
                self.toast = None;
            }
        }
    }

    fn on_exit(&mut self, _gl: Option<&eframe::glow::Context>) {
        if self.state.settings.clear_data_on_exit {
            self.state.history.clear();
        }
        self.persist();
    }
}
