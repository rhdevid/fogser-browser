use eframe::egui::{self, Align, Color32, CornerRadius, Frame, Layout, Margin, RichText, Stroke, Vec2};

use crate::app::FogserApp;
use crate::models::BookmarkItem;
use crate::theme::Palette;
use crate::utils::{extract_search_query, is_internal_url, is_search_url, title_for_url, unique_id};

pub fn render(app: &mut FogserApp, ctx: &egui::Context, p: &Palette) {
    let bar_h = if app.state.settings.compact_mode { 42.0 } else { 52.0 };
    let omni_h = if app.state.settings.compact_mode { 28.0 } else { 32.0 };

    egui::TopBottomPanel::top("fogser_toolbar")
        .exact_height(bar_h)
        .frame(
            Frame::new()
                .fill(p.toolbar)
                .stroke(Stroke::new(1.0, p.border))
                .inner_margin(Margin::symmetric(12, 0)),
        )
        .show(ctx, |ui| {
            ui.horizontal_centered(|ui| {
                let can_back = app.active_tab().history_index > 0;
                let can_fwd =
                    app.active_tab().history_index + 1 < app.active_tab().history.len();

                if ui.add_enabled(can_back, egui::Button::new("←").frame(false)).clicked() {
                    let idx = app.active_tab_index();
                    let tab = &mut app.tabs[idx];
                    tab.history_index -= 1;
                    let target = tab.history[tab.history_index].clone();
                    tab.url = target.clone();
                    tab.title = title_for_url(&target);
                    app.address_draft = target.clone();
                    if is_internal_url(&target) {
                        app.set_webview_visible(false);
                    } else {
                        app.open_url_in_webview(&target);
                    }
                }

                if ui.add_enabled(can_fwd, egui::Button::new("→").frame(false)).clicked() {
                    let idx = app.active_tab_index();
                    let tab = &mut app.tabs[idx];
                    tab.history_index += 1;
                    let target = tab.history[tab.history_index].clone();
                    tab.url = target.clone();
                    tab.title = title_for_url(&target);
                    app.address_draft = target.clone();
                    if is_internal_url(&target) {
                        app.set_webview_visible(false);
                    } else {
                        app.open_url_in_webview(&target);
                    }
                }

                if ui.add(egui::Button::new("↻").frame(false)).clicked() {
                    let current = app.active_tab().url.clone();
                    if is_internal_url(&current) {
                        if is_search_url(&current) {
                            let q = extract_search_query(&current);
                            if !q.is_empty() {
                                app.start_fogser_search(q, ctx);
                            }
                        }
                    } else {
                        app.open_url_in_webview(&current);
                    }
                }

                if app.state.settings.show_home_button
                    && ui.add(egui::Button::new("⌂").frame(false)).clicked()
                {
                    app.navigate_input("fogser://newtab", ctx);
                }

                ui.add_space(6.0);

                // Address bar (omnibox)
                let current_url = app.active_tab().url.clone();
                let is_bookmarked = app.state.bookmarks.iter().any(|b| b.url == current_url);
                let right_reserve = 220.0
                    + if app.state.settings.show_toolbar_extensions { 28.0 } else { 0.0 }
                    + if app.state.settings.show_toolbar_downloads { 28.0 } else { 0.0 };
                let omni_w = (ui.available_width() - right_reserve).max(160.0);

                Frame::new()
                    .fill(p.input)
                    .stroke(Stroke::new(1.0, p.border))
                    .corner_radius(CornerRadius::same(8))
                    .inner_margin(Margin::symmetric(10, 0))
                    .show(ui, |ui| {
                        ui.set_height(omni_h);
                        ui.set_width(omni_w);
                        ui.horizontal_centered(|ui| {
                            ui.label(RichText::new("🔒").size(12.0).color(p.text_muted));

                            let edit = ui.add_sized(
                                Vec2::new((omni_w - 118.0).max(80.0), omni_h - 6.0),
                                egui::TextEdit::singleline(&mut app.address_draft)
                                    .frame(false)
                                    .hint_text("Search with Fogser or enter URL..."),
                            );
                            if edit.lost_focus() && ui.input(|i| i.key_pressed(egui::Key::Enter)) {
                                let q = app.address_draft.clone();
                                app.navigate_input(&q, ctx);
                            }

                            let zoom_text = format!("{}%", app.active_tab().zoom);
                            if ui
                                .add(
                                    egui::Button::new(
                                        RichText::new(zoom_text)
                                            .size(10.5)
                                            .color(p.text_secondary),
                                    )
                                    .fill(p.chip)
                                    .corner_radius(CornerRadius::same(4)),
                                )
                                .clicked()
                            {
                                let steps = [80u32, 90, 100, 110, 125];
                                let idx = app.active_tab_index();
                                let cur = app.tabs[idx].zoom;
                                let next_pos =
                                    steps.iter().position(|&v| v == cur).unwrap_or(2);
                                app.tabs[idx].zoom = steps[(next_pos + 1) % steps.len()];
                            }

                            let star_label = if is_bookmarked { "★" } else { "☆" };
                            let star_color = if is_bookmarked {
                                p.accent
                            } else {
                                p.text_muted
                            };
                            if ui
                                .add(
                                    egui::Button::new(
                                        RichText::new(star_label).color(star_color),
                                    )
                                    .frame(false),
                                )
                                .clicked()
                            {
                                if is_bookmarked {
                                    app.state.bookmarks.retain(|b| b.url != current_url);
                                    app.notify("Bookmark removed");
                                } else {
                                    app.state.bookmarks.insert(
                                        0,
                                        BookmarkItem {
                                            id: unique_id("bm"),
                                            title: title_for_url(&current_url),
                                            url: current_url.clone(),
                                            folder: "Bookmarks Bar".into(),
                                        },
                                    );
                                    app.notify("Saved to Bookmarks Bar");
                                }
                                app.persist();
                            }

                            if ui
                                .add(
                                    egui::Button::new(
                                        RichText::new("⌕").size(14.0).color(p.text_muted),
                                    )
                                    .frame(false),
                                )
                                .clicked()
                            {
                                let q = app.address_draft.clone();
                                app.navigate_input(&q, ctx);
                            }
                        });
                    });

                ui.with_layout(Layout::right_to_left(Align::Center), |ui| {
                    let profile_label = app
                        .state
                        .auth_user
                        .as_ref()
                        .map(|u| {
                            u.name
                                .chars()
                                .next()
                                .unwrap_or('A')
                                .to_uppercase()
                                .to_string()
                        })
                        .unwrap_or_else(|| {
                            app.state
                                .settings
                                .user_name
                                .chars()
                                .next()
                                .unwrap_or('A')
                                .to_uppercase()
                                .to_string()
                        });

                    if ui
                        .add(
                            egui::Button::new(
                                RichText::new(profile_label)
                                    .size(11.5)
                                    .strong()
                                    .color(p.text_primary),
                            )
                            .fill(p.active_tab)
                            .corner_radius(CornerRadius::same(14))
                            .min_size(Vec2::new(28.0, 28.0)),
                        )
                        .clicked()
                    {
                        app.auth_modal_open = true;
                        app.set_webview_visible(false);
                    }

                    if app.state.settings.show_toolbar_downloads
                        && ui
                            .add(egui::Button::new("↓").frame(false))
                            .on_hover_text("Downloads")
                            .clicked()
                    {
                        app.navigate_input("fogser://downloads", ctx);
                    }

                    if app.state.settings.show_toolbar_extensions
                        && ui
                            .add(egui::Button::new("🧩").frame(false))
                            .on_hover_text("Extensions")
                            .clicked()
                    {
                        app.navigate_input("fogser://extensions", ctx);
                    }

                    if ui
                        .add(
                            egui::Button::new(
                                RichText::new("Settings").size(12.0).color(p.text_secondary),
                            )
                            .fill(Color32::TRANSPARENT)
                            .stroke(Stroke::new(1.0, p.border))
                            .corner_radius(CornerRadius::same(7)),
                        )
                        .clicked()
                    {
                        app.navigate_input("fogser://settings", ctx);
                    }
                });
            });
        });

    // Optional Bookmarks Bar controlled by Settings -> Appearance.
    if app.state.settings.show_bookmarks_bar {
        egui::TopBottomPanel::top("fogser_bookmarks_bar")
            .exact_height(30.0)
            .frame(
                Frame::new()
                    .fill(p.toolbar)
                    .stroke(Stroke::new(1.0, p.border))
                    .inner_margin(Margin::symmetric(14, 0)),
            )
            .show(ctx, |ui| {
                ui.horizontal_centered(|ui| {
                    let bar_items: Vec<(String, String)> = app
                        .state
                        .bookmarks
                        .iter()
                        .filter(|b| b.folder == "Bookmarks Bar")
                        .map(|b| (b.title.clone(), b.url.clone()))
                        .collect();
                    if bar_items.is_empty() {
                        if ui
                            .add(
                                egui::Button::new(
                                    RichText::new("Bookmarks Bar is empty · Click to add bookmarks")
                                        .size(11.5)
                                        .color(p.text_muted),
                                )
                                .frame(false),
                            )
                            .clicked()
                        {
                            app.navigate_input("fogser://bookmarks", ctx);
                        }
                    } else {
                        for (title, url) in bar_items {
                            if ui
                                .add(
                                    egui::Button::new(
                                        RichText::new(title).size(11.5).color(p.text_secondary),
                                    )
                                    .frame(false),
                                )
                                .clicked()
                            {
                                app.navigate_input(&url, ctx);
                            }
                        }
                    }
                });
            });
    }
}
