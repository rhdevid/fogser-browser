use eframe::egui::{
    self, pos2, vec2, Align, Align2, Color32, CornerRadius, CursorIcon, FontId, Frame, Layout,
    Margin, Rect, RichText, Sense, Stroke, StrokeKind, Vec2,
};

use crate::app::FogserApp;
use crate::models::BookmarkItem;
use crate::theme::Palette;
use crate::ui::icons::{draw_icon, icon_button, toolbar_pill_button, Icon};
use crate::utils::{extract_search_query, is_internal_url, is_search_url, title_for_url, unique_id};

pub fn render(app: &mut FogserApp, ctx: &egui::Context, p: &Palette) {
    let bar_h = if app.state.settings.compact_mode { 44.0 } else { 52.0 };
    let omni_h = if app.state.settings.compact_mode { 28.0 } else { 32.0 };

    let inner = egui::TopBottomPanel::top("fogser_toolbar")
        .exact_height(bar_h)
        .frame(
            Frame::new()
                .fill(p.toolbar)
                .inner_margin(Margin::symmetric(12, 0)),
        )
        .show(ctx, |ui| {
            ui.horizontal_centered(|ui| {
                ui.spacing_mut().item_spacing.x = 4.0;

                // Navigation controls
                let can_back = app.active_tab().history_index > 0;
                let can_fwd =
                    app.active_tab().history_index + 1 < app.active_tab().history.len();

                if icon_button(ui, Icon::ArrowLeft, 30.0, 15.0, can_back, false, p, "Back")
                    .clicked()
                {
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

                if icon_button(
                    ui,
                    Icon::ArrowRight,
                    30.0,
                    15.0,
                    can_fwd,
                    false,
                    p,
                    "Forward",
                )
                .clicked()
                {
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

                if icon_button(ui, Icon::Reload, 30.0, 14.5, true, false, p, "Reload").clicked() {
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
                    && icon_button(ui, Icon::Home, 30.0, 14.5, true, false, p, "Home").clicked()
                {
                    app.navigate_input("fogser://newtab", ctx);
                }

                ui.add_space(6.0);

                // Compute exact space needed by right-side buttons so the omnibox never overlaps
                let show_ext = app.state.settings.show_toolbar_extensions;
                let show_dl = app.state.settings.show_toolbar_downloads;
                let wide_toolbar = ui.available_width() >= 760.0;
                let right_reserve = 36.0 // Avatar
                    + 14.0 // Gap
                    + if wide_toolbar { 174.0 } else { 0.0 } // Share + New Tab
                    + if show_ext { 34.0 } else { 0.0 }
                    + if show_dl { 34.0 } else { 0.0 };

                let current_url = app.active_tab().url.clone();
                let is_bookmarked = app.state.bookmarks.iter().any(|b| b.url == current_url);
                let omni_w = (ui.available_width() - right_reserve).clamp(160.0, 620.0);

                Frame::new()
                    .fill(p.input)
                    .stroke(Stroke::new(1.0, p.border))
                    .corner_radius(CornerRadius::same(8))
                    .inner_margin(Margin::symmetric(10, 0))
                    .show(ui, |ui| {
                        ui.set_height(omni_h);
                        ui.set_width((omni_w - 20.0).max(120.0));
                        ui.horizontal_centered(|ui| {
                            ui.spacing_mut().item_spacing.x = 4.0;

                            let left_icon = if is_search_url(&current_url) {
                                Icon::Search
                            } else {
                                Icon::Lock
                            };
                            let (lock_r, _) =
                                ui.allocate_exact_size(Vec2::splat(14.0), Sense::hover());
                            draw_icon(ui.painter(), lock_r, left_icon, p.text_muted);

                            ui.add_space(2.0);
                            let controls_w = 104.0;
                            let input_w = (ui.available_width() - controls_w).max(60.0);
                            let edit = ui.add_sized(
                                vec2(input_w, omni_h - 6.0),
                                egui::TextEdit::singleline(&mut app.address_draft)
                                    .id(egui::Id::new("fogser_omnibox"))
                                    .frame(false)
                                    .hint_text(
                                        RichText::new("Search with Fogser or enter URL...")
                                            .color(p.text_muted),
                                    ),
                            );
                            if edit.lost_focus() && ui.input(|i| i.key_pressed(egui::Key::Enter)) {
                                let q = app.address_draft.clone();
                                app.navigate_input(&q, ctx);
                            }

                            // Compact zoom chip
                            let zoom_text = format!("{}%", app.active_tab().zoom);
                            let (zr, zresp) = ui.allocate_exact_size(vec2(38.0, 20.0), Sense::click());
                            if ui.is_rect_visible(zr) {
                                let zbg = if zresp.hovered() {
                                    p.surface_hover
                                } else {
                                    p.chip
                                };
                                ui.painter()
                                    .rect_filled(zr, CornerRadius::same(4), zbg);
                                ui.painter().text(
                                    zr.center(),
                                    Align2::CENTER_CENTER,
                                    zoom_text,
                                    FontId::proportional(10.5),
                                    p.text_secondary,
                                );
                            }
                            if zresp
                                .on_hover_cursor(CursorIcon::PointingHand)
                                .on_hover_text("Cycle page zoom")
                                .clicked()
                            {
                                let steps = [80u32, 90, 100, 110, 125];
                                let idx = app.active_tab_index();
                                let cur = app.tabs[idx].zoom;
                                let next_pos =
                                    steps.iter().position(|&v| v == cur).unwrap_or(2);
                                app.tabs[idx].zoom = steps[(next_pos + 1) % steps.len()];
                            }

                            // Bookmark star icon
                            let star_icon = if is_bookmarked {
                                Icon::StarFilled
                            } else {
                                Icon::Star
                            };
                            if icon_button(
                                ui,
                                star_icon,
                                24.0,
                                13.5,
                                true,
                                is_bookmarked,
                                p,
                                if is_bookmarked {
                                    "Remove bookmark"
                                } else {
                                    "Bookmark this page"
                                },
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

                            // Search submit button
                            if icon_button(ui, Icon::Search, 24.0, 13.5, true, false, p, "Search")
                                .clicked()
                            {
                                let q = app.address_draft.clone();
                                app.navigate_input(&q, ctx);
                            }
                        });
                    });

                // Right-aligned toolbar actions
                ui.with_layout(Layout::right_to_left(Align::Center), |ui| {
                    ui.spacing_mut().item_spacing.x = 6.0;

                    let profile_initial = app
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

                    // Circular avatar button
                    let (av_rect, av_resp) =
                        ui.allocate_exact_size(Vec2::splat(29.0), Sense::click());
                    if ui.is_rect_visible(av_rect) {
                        ui.painter()
                            .circle_filled(av_rect.center(), 14.0, p.active_tab);
                        ui.painter().circle_stroke(
                            av_rect.center(),
                            14.0,
                            Stroke::new(
                                1.0,
                                if av_resp.hovered() {
                                    p.border_strong
                                } else {
                                    p.border
                                },
                            ),
                        );
                        ui.painter().text(
                            av_rect.center(),
                            Align2::CENTER_CENTER,
                            profile_initial,
                            FontId::proportional(11.5),
                            p.text_primary,
                        );
                    }
                    if av_resp
                        .on_hover_cursor(CursorIcon::PointingHand)
                        .on_hover_text("Account profile")
                        .clicked()
                    {
                        app.auth_modal_open = true;
                        app.set_webview_visible(false);
                    }

                    if show_dl
                        && icon_button(
                            ui,
                            Icon::Download,
                            30.0,
                            15.0,
                            true,
                            current_url == "fogser://downloads",
                            p,
                            "Downloads",
                        )
                        .clicked()
                    {
                        app.navigate_input("fogser://downloads", ctx);
                    }

                    if show_ext
                        && icon_button(
                            ui,
                            Icon::Puzzle,
                            30.0,
                            15.0,
                            true,
                            current_url == "fogser://extensions",
                            p,
                            "Extensions",
                        )
                        .clicked()
                    {
                        app.navigate_input("fogser://extensions", ctx);
                    }

                    if wide_toolbar {
                        if toolbar_pill_button(ui, Some(Icon::Plus), "New Tab", p).clicked() {
                            app.new_tab("fogser://newtab");
                        }
                        if toolbar_pill_button(ui, Some(Icon::Share), "Share", p).clicked() {
                            ctx.copy_text(current_url.clone());
                            app.notify("Link copied to clipboard");
                        }
                    }
                });
            });
        });

    // Single crisp bottom hairline divider
    let panel_rect = inner.response.rect;
    ctx.layer_painter(egui::LayerId::new(
        egui::Order::Middle,
        egui::Id::new("fogser_toolbar_seam"),
    ))
    .line_segment(
        [
            pos2(panel_rect.left(), panel_rect.bottom()),
            pos2(panel_rect.right(), panel_rect.bottom()),
        ],
        Stroke::new(1.0, p.border),
    );

    // Optional Bookmarks Bar controlled by Settings -> Appearance
    if app.state.settings.show_bookmarks_bar {
        let bm_inner = egui::TopBottomPanel::top("fogser_bookmarks_bar")
            .exact_height(32.0)
            .frame(
                Frame::new()
                    .fill(p.toolbar)
                    .inner_margin(Margin::symmetric(14, 0)),
            )
            .show(ctx, |ui| {
                ui.horizontal_centered(|ui| {
                    ui.spacing_mut().item_spacing.x = 6.0;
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
                                    RichText::new("Bookmarks Bar is empty · Click to manage")
                                        .size(11.5)
                                        .color(p.text_muted),
                                )
                                .frame(false),
                            )
                            .on_hover_cursor(CursorIcon::PointingHand)
                            .clicked()
                        {
                            app.navigate_input("fogser://bookmarks", ctx);
                        }
                    } else {
                        for (title, url) in bar_items {
                            let resp = ui
                                .add(
                                    egui::Button::new(
                                        RichText::new(title).size(11.5).color(p.text_secondary),
                                    )
                                    .fill(Color32::TRANSPARENT)
                                    .corner_radius(CornerRadius::same(5)),
                                )
                                .on_hover_cursor(CursorIcon::PointingHand);
                            if resp.hovered() {
                                ui.painter().rect_stroke(
                                    resp.rect,
                                    CornerRadius::same(5),
                                    Stroke::new(1.0, p.border),
                                    StrokeKind::Inside,
                                );
                            }
                            if resp.clicked() {
                                app.navigate_input(&url, ctx);
                            }
                        }
                    }
                });
            });

        let bm_rect = bm_inner.response.rect;
        ctx.layer_painter(egui::LayerId::new(
            egui::Order::Middle,
            egui::Id::new("fogser_bookmarks_bar_seam"),
        ))
        .line_segment(
            [
                pos2(bm_rect.left(), bm_rect.bottom()),
                pos2(bm_rect.right(), bm_rect.bottom()),
            ],
            Stroke::new(1.0, p.border),
        );
    }
}
