use eframe::egui::{
    self, Align, Color32, CornerRadius, Frame, Layout, Margin, RichText, ScrollArea, Stroke, Vec2,
};

use crate::app::FogserApp;
use crate::search::SearchResult;
use crate::theme::Palette;
use crate::utils::domain_label;

const SEARCH_TABS: [&str; 6] = ["All", "Images", "Videos", "News", "Maps", "Code"];

fn link_blue(p: &Palette) -> Color32 {
    if p.is_dark {
        Color32::from_rgb(122, 179, 255)
    } else {
        Color32::from_rgb(29, 78, 216)
    }
}

fn format_breadcrumb(url: &str, domain: &str) -> String {
    let base = if domain.trim().is_empty() {
        domain_label(url)
    } else {
        domain.trim().trim_start_matches("www.").to_string()
    };

    let without_scheme = url
        .split_once("://")
        .map(|(_, rest)| rest)
        .unwrap_or(url);
    let path_part = without_scheme
        .split_once('/')
        .map(|(_, rest)| rest)
        .unwrap_or("");
    let path_clean = path_part
        .split('?')
        .next()
        .unwrap_or("")
        .split('#')
        .next()
        .unwrap_or("");
    let segments: Vec<&str> = path_clean
        .split('/')
        .filter(|s| !s.is_empty())
        .take(3)
        .collect();

    if segments.is_empty() {
        base
    } else {
        format!("{base} › {}", segments.join(" › "))
    }
}

fn category_links(tab: usize, query: &str) -> Vec<(&'static str, &'static str, String, &'static str)> {
    let enc = urlencoding::encode(query.trim()).into_owned();
    if enc.is_empty() {
        return Vec::new();
    }
    match tab {
        1 => vec![
            (
                "DuckDuckGo Images",
                "duckduckgo.com",
                format!("https://duckduckgo.com/?q={enc}&iax=images&ia=images"),
                "Private image search with clean grid preview.",
            ),
            (
                "Google Images",
                "images.google.com",
                format!("https://www.google.com/search?tbm=isch&q={enc}"),
                "Visual results and high-resolution photos across the web.",
            ),
            (
                "Unsplash",
                "unsplash.com",
                format!("https://unsplash.com/s/photos/{enc}"),
                "Free high-resolution photography and artwork.",
            ),
        ],
        2 => vec![
            (
                "YouTube",
                "youtube.com",
                format!("https://www.youtube.com/results?search_query={enc}"),
                "Tutorials, reviews, talks, and creator channels.",
            ),
            (
                "DuckDuckGo Videos",
                "duckduckgo.com",
                format!("https://duckduckgo.com/?q={enc}&iax=videos&ia=videos"),
                "Private video discovery across multiple platforms.",
            ),
            (
                "Vimeo",
                "vimeo.com",
                format!("https://vimeo.com/search?q={enc}"),
                "Independent films, design reels, and creator videos.",
            ),
        ],
        3 => vec![
            (
                "Google News",
                "news.google.com",
                format!("https://news.google.com/search?q={enc}"),
                "Latest headlines and coverage from global publishers.",
            ),
            (
                "DuckDuckGo News",
                "duckduckgo.com",
                format!("https://duckduckgo.com/?q={enc}&iar=news&ia=news"),
                "Private news search sorted by relevance and recency.",
            ),
            (
                "Reuters",
                "reuters.com",
                format!("https://www.reuters.com/site-search/?query={enc}"),
                "International reporting, business, and technology news.",
            ),
        ],
        4 => vec![
            (
                "OpenStreetMap",
                "openstreetmap.org",
                format!("https://www.openstreetmap.org/search?query={enc}"),
                "Open collaborative world map with street-level detail.",
            ),
            (
                "Google Maps",
                "maps.google.com",
                format!("https://www.google.com/maps/search/{enc}"),
                "Places, reviews, directions, and transit routing.",
            ),
            (
                "Bing Maps",
                "bing.com/maps",
                format!("https://www.bing.com/maps?q={enc}"),
                "Satellite views, landmarks, and driving routes.",
            ),
        ],
        5 => vec![
            (
                "GitHub",
                "github.com",
                format!("https://github.com/search?q={enc}&type=repositories"),
                "Open-source repositories, issues, and code snippets.",
            ),
            (
                "MDN Web Docs",
                "developer.mozilla.org",
                format!("https://developer.mozilla.org/en-US/search?q={enc}"),
                "Web platform references for HTML, CSS, JavaScript, and APIs.",
            ),
            (
                "Stack Overflow",
                "stackoverflow.com",
                format!("https://stackoverflow.com/search?q={enc}"),
                "Developer Q&A, debugging solutions, and examples.",
            ),
            (
                "crates.io",
                "crates.io",
                format!("https://crates.io/search?q={enc}"),
                "Package registry and documentation search.",
            ),
        ],
        _ => Vec::new(),
    }
}

pub fn render(app: &mut FogserApp, ui: &mut egui::Ui, ctx: &egui::Context, p: &Palette) {
    let active_query = app.search_query_active.trim().to_string();
    let blue = link_blue(p);

    if active_query.is_empty() {
        render_empty_search(app, ui, ctx, p);
        return;
    }

    let mut submit_query: Option<String> = None;
    let mut clicked_url: Option<String> = None;
    let mut reset_search = false;

    ScrollArea::vertical().show(ui, |ui| {
        let max_w = ui.available_width().min(1080.0);
        ui.vertical_centered(|ui| {
            ui.set_max_width(max_w);
            ui.with_layout(Layout::top_down(Align::LEFT), |ui| {
                ui.add_space(18.0);

                // Google-style inline search header
                ui.horizontal(|ui| {
                    let logo_resp = ui
                        .add(
                            egui::Button::new(
                                RichText::new("F  Fogser")
                                    .size(21.0)
                                    .strong()
                                    .color(p.text_primary),
                            )
                            .frame(false),
                        );
                    if logo_resp.clicked() {
                        reset_search = true;
                    }

                    ui.add_space(16.0);

                    let bar_w = (ui.available_width() - 24.0).clamp(220.0, 580.0);
                    Frame::new()
                        .fill(p.input)
                        .stroke(Stroke::new(1.0, p.border))
                        .corner_radius(CornerRadius::same(10))
                        .inner_margin(Margin::symmetric(12, 5))
                        .show(ui, |ui| {
                            ui.set_width(bar_w);
                            ui.horizontal(|ui| {
                                let input_w = (bar_w - 112.0).max(100.0);
                                let edit = ui.add_sized(
                                    Vec2::new(input_w, 28.0),
                                    egui::TextEdit::singleline(&mut app.search_bar_draft)
                                        .frame(false)
                                        .hint_text("Search with Fogser..."),
                                );
                                let enter = edit.lost_focus()
                                    && ui.input(|i| i.key_pressed(egui::Key::Enter));

                                if !app.search_bar_draft.is_empty()
                                    && ui
                                        .add(
                                            egui::Button::new(
                                                RichText::new("×").size(15.0).color(p.text_muted),
                                            )
                                            .frame(false),
                                        )
                                        .clicked()
                                {
                                    app.search_bar_draft.clear();
                                }

                                let btn = ui
                                    .add(
                                        egui::Button::new(
                                            RichText::new("Search")
                                                .size(12.5)
                                                .strong()
                                                .color(p.btn_fg),
                                        )
                                        .fill(p.btn_bg)
                                        .corner_radius(CornerRadius::same(6))
                                        .min_size(Vec2::new(64.0, 28.0)),
                                    )
                                    .clicked();

                                if (enter || btn) && !app.search_bar_draft.trim().is_empty() {
                                    submit_query = Some(app.search_bar_draft.trim().to_string());
                                }
                            });
                        });
                });

                ui.add_space(14.0);

                // Category tabs with bottom underline
                ui.horizontal(|ui| {
                    ui.spacing_mut().item_spacing.x = 22.0;
                    for (idx, label) in SEARCH_TABS.iter().enumerate() {
                        let is_active = app.search_tab == idx;
                        let text_color = if is_active {
                            p.text_primary
                        } else {
                            p.text_muted
                        };
                        let resp = ui.add(
                            egui::Button::new(RichText::new(*label).size(13.0).color(text_color))
                                .frame(false),
                        );
                        if is_active {
                            let rect = resp.rect;
                            ui.painter().line_segment(
                                [
                                    egui::pos2(rect.left(), rect.bottom() + 4.0),
                                    egui::pos2(rect.right(), rect.bottom() + 4.0),
                                ],
                                Stroke::new(2.0, p.accent),
                            );
                        }
                        if resp.clicked() {
                            app.search_tab = idx;
                        }
                    }
                });

                ui.add_space(5.0);
                let line_y = ui.cursor().top();
                ui.painter().line_segment(
                    [
                        egui::pos2(ui.min_rect().left(), line_y),
                        egui::pos2(ui.min_rect().left() + max_w, line_y),
                    ],
                    Stroke::new(1.0, p.border),
                );
                ui.add_space(14.0);

                // Stats line (real count + real measured latency)
                let cat_items = category_links(app.search_tab, &active_query);
                let stats_text = if app.search_tab == 0 && app.search_loading {
                    "Searching Fogser index...".to_string()
                } else {
                    let count = if app.search_tab == 0 {
                        app.search_results.len()
                    } else {
                        cat_items.len()
                    };
                    let unit = if count == 1 { "result" } else { "results" };
                    match (app.search_tab, app.search_elapsed_ms) {
                        (0, Some(ms)) => format!(
                            "{count} {unit} ({:.2} seconds) · Private Search · Zero Trackers",
                            ms as f64 / 1000.0
                        ),
                        _ => format!("{count} {unit} · Private Search · Zero Trackers"),
                    }
                };
                ui.label(RichText::new(stats_text).size(12.0).color(p.text_muted));
                ui.add_space(18.0);

                // Two-column SERP layout (left organic results, right info panel)
                let is_wide = ui.available_width() >= 760.0;
                let right_w = 300.0;
                let gap = 36.0;
                let left_w = if is_wide {
                    (ui.available_width() - right_w - gap).max(320.0)
                } else {
                    ui.available_width()
                };

                let is_fogser_entity = active_query.to_ascii_lowercase().contains("fogser");
                let featured: Option<SearchResult> = app
                    .search_results
                    .iter()
                    .find(|r| r.boosted)
                    .or_else(|| app.search_results.first())
                    .cloned();

                if is_wide {
                    ui.horizontal_top(|ui| {
                        ui.allocate_ui_with_layout(
                            Vec2::new(left_w, 0.0),
                            Layout::top_down(Align::LEFT),
                            |ui| {
                                render_left_column(
                                    app,
                                    ui,
                                    p,
                                    blue,
                                    &active_query,
                                    &cat_items,
                                    &mut clicked_url,
                                );
                            },
                        );

                        ui.add_space(gap);

                        ui.allocate_ui_with_layout(
                            Vec2::new(right_w, 0.0),
                            Layout::top_down(Align::LEFT),
                            |ui| {
                                render_knowledge_panel(
                                    ui,
                                    p,
                                    blue,
                                    is_fogser_entity,
                                    featured.as_ref(),
                                    &mut clicked_url,
                                );
                            },
                        );
                    });
                } else {
                    render_left_column(
                        app,
                        ui,
                        p,
                        blue,
                        &active_query,
                        &cat_items,
                        &mut clicked_url,
                    );
                }

                ui.add_space(32.0);
            });
        });
    });

    if reset_search {
        app.search_query_active.clear();
        app.search_bar_draft.clear();
        app.search_results.clear();
        app.search_error = None;
        app.search_elapsed_ms = None;
        app.set_tab_url("fogser://search");
    } else if let Some(q) = submit_query {
        app.start_fogser_search(q, ctx);
    } else if let Some(url) = clicked_url {
        if url.starts_with("fogser://") {
            app.navigate_input(&url, ctx);
        } else {
            app.open_url_in_webview(&url);
        }
    }
}

fn render_left_column(
    app: &FogserApp,
    ui: &mut egui::Ui,
    p: &Palette,
    blue: Color32,
    active_query: &str,
    cat_items: &[(&'static str, &'static str, String, &'static str)],
    clicked_url: &mut Option<String>,
) {
    if app.search_tab != 0 {
        for (name, domain, url, note) in cat_items {
            ui.label(
                RichText::new(format!("{domain} › search"))
                    .size(12.0)
                    .color(p.text_muted),
            );
            ui.add_space(2.0);
            let title_link = ui.link(
                RichText::new(format!("{name} — {active_query}"))
                    .size(17.5)
                    .color(blue),
            );
            if title_link.clicked() {
                *clicked_url = Some(url.clone());
            }
            ui.add_space(3.0);
            ui.label(RichText::new(*note).size(13.0).color(p.text_secondary));
            ui.add_space(22.0);
        }
        return;
    }

    if app.search_loading {
        ui.horizontal(|ui| {
            ui.spinner();
            ui.add_space(8.0);
            ui.label(
                RichText::new("Loading results from Fogser Search...").color(p.text_muted),
            );
        });
        return;
    }

    if let Some(err) = &app.search_error {
        Frame::new()
            .fill(p.surface)
            .stroke(Stroke::new(1.0, p.danger_fg.linear_multiply(0.5)))
            .corner_radius(CornerRadius::same(10))
            .inner_margin(Margin::same(16))
            .show(ui, |ui| {
                ui.label(
                    RichText::new("Could not reach Fogser Search API")
                        .strong()
                        .color(p.danger_fg),
                );
                ui.add_space(4.0);
                ui.label(RichText::new(err).size(12.5).color(p.text_muted));
            });
        return;
    }

    if app.search_results.is_empty() {
        ui.label(
            RichText::new(format!("No results found for \"{active_query}\""))
                .size(16.0)
                .strong()
                .color(p.text_primary),
        );
        ui.add_space(6.0);
        ui.label(
            RichText::new("Try different keywords or switch to Images, Videos, News, Maps, or Code.")
                .size(13.0)
                .color(p.text_muted),
        );
        return;
    }

    // Unboxed Google-style organic results list
    for item in &app.search_results {
        let crumb = format_breadcrumb(&item.url, &item.domain);
        ui.horizontal_wrapped(|ui| {
            ui.label(RichText::new(crumb).size(12.0).color(p.text_muted));
            if item.boosted {
                ui.label(
                    RichText::new("[RHDev Verified]")
                        .size(11.0)
                        .strong()
                        .color(p.verified_fg),
                );
            }
        });
        ui.add_space(2.0);
        let title_link = ui.link(RichText::new(&item.title).size(18.0).color(blue));
        if title_link.clicked() {
            *clicked_url = Some(item.url.clone());
        }
        ui.add_space(3.0);
        ui.label(
            RichText::new(&item.description)
                .size(13.2)
                .color(p.text_secondary),
        );
        ui.add_space(24.0);
    }
}

fn render_knowledge_panel(
    ui: &mut egui::Ui,
    p: &Palette,
    blue: Color32,
    is_fogser_entity: bool,
    featured: Option<&SearchResult>,
    clicked_url: &mut Option<String>,
) {
    if is_fogser_entity {
        Frame::new()
            .fill(p.surface)
            .stroke(Stroke::new(1.0, p.border))
            .corner_radius(CornerRadius::same(12))
            .inner_margin(Margin::same(18))
            .show(ui, |ui| {
                ui.set_width(ui.available_width());
                ui.label(
                    RichText::new("Fogser Browser")
                        .size(17.0)
                        .strong()
                        .color(p.text_primary),
                );
                ui.label(RichText::new("Web Browser").size(12.0).color(p.text_muted));
                ui.add_space(12.0);
                ui.separator();
                ui.add_space(10.0);
                ui.label(
                    RichText::new(
                        "A clean, minimalist web browser designed for fast everyday browsing with built-in private search and customizable Light and Dark themes.",
                    )
                    .size(12.8)
                    .color(p.text_secondary),
                );
                ui.add_space(12.0);
                ui.separator();
                ui.add_space(10.0);

                for (k, v) in [
                    ("Latest release", "v1.4.2"),
                    ("Search engine", "Fogser Search"),
                    ("Appearance", "Light, Dark & System"),
                    ("Privacy", "Zero Trackers"),
                ] {
                    ui.horizontal(|ui| {
                        ui.allocate_ui(Vec2::new(108.0, 18.0), |ui| {
                            ui.label(RichText::new(k).size(12.0).color(p.text_muted));
                        });
                        ui.label(RichText::new(v).size(12.0).color(p.text_primary));
                    });
                    ui.add_space(4.0);
                }

                ui.add_space(8.0);
                ui.separator();
                ui.add_space(8.0);
                ui.horizontal(|ui| {
                    if ui.link(RichText::new("Settings").size(12.5).color(blue)).clicked() {
                        *clicked_url = Some("fogser://settings".into());
                    }
                    ui.label(RichText::new("·").color(p.text_muted));
                    if ui.link(RichText::new("Help guide").size(12.5).color(blue)).clicked() {
                        *clicked_url = Some("fogser://help".into());
                    }
                });
            });
    } else if let Some(top) = featured {
        Frame::new()
            .fill(p.surface)
            .stroke(Stroke::new(1.0, p.border))
            .corner_radius(CornerRadius::same(12))
            .inner_margin(Margin::same(18))
            .show(ui, |ui| {
                ui.set_width(ui.available_width());
                let dom = if top.domain.trim().is_empty() {
                    domain_label(&top.url)
                } else {
                    top.domain.clone()
                };
                ui.label(RichText::new(&dom).size(12.0).color(p.text_muted));
                ui.add_space(4.0);
                ui.label(
                    RichText::new(&top.title)
                        .size(16.0)
                        .strong()
                        .color(p.text_primary),
                );
                if top.boosted {
                    ui.add_space(4.0);
                    ui.label(
                        RichText::new("[RHDev Verified]")
                            .size(11.0)
                            .strong()
                            .color(p.verified_fg),
                    );
                }
                ui.add_space(10.0);
                ui.separator();
                ui.add_space(10.0);
                ui.label(
                    RichText::new(&top.description)
                        .size(12.8)
                        .color(p.text_secondary),
                );
                ui.add_space(12.0);
                if ui.link(RichText::new("Open site").size(12.5).color(blue)).clicked() {
                    *clicked_url = Some(top.url.clone());
                }
            });
    }
}

fn render_empty_search(app: &mut FogserApp, ui: &mut egui::Ui, ctx: &egui::Context, p: &Palette) {
    let mut submit_query: Option<String> = None;
    ui.vertical_centered(|ui| {
        ui.add_space((ui.available_height() * 0.18).max(40.0));
        ui.label(
            RichText::new("F  Fogser")
                .size(28.0)
                .strong()
                .color(p.text_primary),
        );
        ui.add_space(18.0);
        let search_w = ui.available_width().min(540.0);
        Frame::new()
            .fill(p.input)
            .stroke(Stroke::new(1.0, p.border))
            .corner_radius(CornerRadius::same(10))
            .inner_margin(Margin::symmetric(14, 6))
            .show(ui, |ui| {
                ui.set_width(search_w);
                ui.horizontal(|ui| {
                    let input_w = (search_w - 86.0).max(120.0);
                    let edit = ui.add_sized(
                        Vec2::new(input_w, 28.0),
                        egui::TextEdit::singleline(&mut app.search_bar_draft)
                            .frame(false)
                            .hint_text("Search the web privately with Fogser..."),
                    );
                    let enter = edit.lost_focus() && ui.input(|i| i.key_pressed(egui::Key::Enter));
                    let btn = ui
                        .add(
                            egui::Button::new(
                                RichText::new("Search")
                                    .size(12.5)
                                    .strong()
                                    .color(p.btn_fg),
                            )
                            .fill(p.btn_bg)
                            .corner_radius(CornerRadius::same(6))
                            .min_size(Vec2::new(66.0, 28.0)),
                        )
                        .clicked();
                    if (enter || btn) && !app.search_bar_draft.trim().is_empty() {
                        submit_query = Some(app.search_bar_draft.trim().to_string());
                    }
                });
            });
        ui.add_space(10.0);
        ui.label(
            RichText::new("Private Search · Zero Trackers")
                .size(12.5)
                .color(p.text_muted),
        );
    });

    if let Some(q) = submit_query {
        app.start_fogser_search(q, ctx);
    }
}
