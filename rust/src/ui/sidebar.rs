use eframe::egui::{
    self, pos2, vec2, Align, Align2, Color32, CornerRadius, CursorIcon, Frame, Layout, Margin,
    Rect, ScrollArea, Sense, Stroke, Vec2,
};

use crate::app::FogserApp;
use crate::fonts;
use crate::models::{SidebarPosition, TabCloseBehavior};
use crate::theme::Palette;
use crate::ui::icons::{draw_icon, draw_logo_mark, hairline_divider, nav_row, Icon};
use crate::utils::{is_internal_url, is_search_url};

pub fn render(app: &mut FogserApp, ctx: &egui::Context, p: &Palette) {
    let bar_h = if app.state.settings.compact_mode { 44.0 } else { 52.0 };
    let item_h = if app.state.settings.compact_mode { 30.0 } else { 35.0 };
    let sidebar_pos = app.state.settings.sidebar_position;

    let side_panel = match sidebar_pos {
        SidebarPosition::Left => egui::SidePanel::left("fogser_sidebar"),
        SidebarPosition::Right => egui::SidePanel::right("fogser_sidebar"),
    };

    let logo_tex = app.logo_tex.clone();
    let inner = side_panel
        .exact_width(216.0)
        .resizable(false)
        .frame(
            Frame::new()
                .fill(p.sidebar)
                .inner_margin(Margin::symmetric(10, 0)),
        )
        .show(ctx, |ui| {
            // Brand header with official Fogser PNG logo mark + semibold wordmark
            let (brand_rect, brand_resp) =
                ui.allocate_exact_size(vec2(ui.available_width(), bar_h), Sense::click());
            let brand_resp = brand_resp.on_hover_cursor(CursorIcon::PointingHand);
            if ui.is_rect_visible(brand_rect) {
                let logo_rect = Rect::from_center_size(
                    pos2(brand_rect.left() + 18.0, brand_rect.center().y),
                    Vec2::splat(22.0),
                );
                draw_logo_mark(ui.painter(), logo_rect, p.text_primary, logo_tex.as_ref());
                ui.painter().text(
                    pos2(brand_rect.left() + 38.0, brand_rect.center().y),
                    Align2::LEFT_CENTER,
                    "Fogser",
                    fonts::semibold(15.5),
                    p.text_primary,
                );
            }
            if brand_resp.clicked() {
                app.navigate_input("fogser://newtab", ctx);
            }

            ui.add_space(6.0);

            let tab_rows: Vec<(u64, String, String)> = app
                .tabs
                .iter()
                .map(|t| (t.id, t.title.clone(), t.url.clone()))
                .collect();
            let mut close_req: Option<u64> = None;
            let mut select_req: Option<u64> = None;

            let footer_reserve = item_h * 2.0 + 36.0;
            ScrollArea::vertical()
                .id_salt("tabs_scroll")
                .max_height((ui.available_height() - footer_reserve).max(120.0))
                .show(ui, |ui| {
                    // Open tabs list
                    for (id, title, url) in tab_rows {
                        let is_active = id == app.active_tab_id;
                        let w = ui.available_width();
                        let (row_rect, row_resp) =
                            ui.allocate_exact_size(vec2(w, item_h), Sense::click());
                        let row_resp = row_resp.on_hover_cursor(CursorIcon::PointingHand);
                        let hovered = ui.rect_contains_pointer(row_rect);

                        if ui.is_rect_visible(row_rect) {
                            let bg = if is_active {
                                p.active_tab
                            } else if hovered {
                                p.hover
                            } else {
                                Color32::TRANSPARENT
                            };
                            if bg != Color32::TRANSPARENT {
                                ui.painter()
                                    .rect_filled(row_rect, CornerRadius::same(7), bg);
                            }

                            let tab_icon = if is_search_url(&url) {
                                Icon::Search
                            } else if is_internal_url(&url) {
                                Icon::Tab
                            } else {
                                Icon::Globe
                            };
                            let icon_color = if is_active || hovered {
                                p.text_primary
                            } else {
                                p.text_muted
                            };
                            let icon_rect = Rect::from_center_size(
                                pos2(row_rect.left() + 18.0, row_rect.center().y),
                                Vec2::splat(14.5),
                            );
                            draw_icon(ui.painter(), icon_rect, tab_icon, icon_color);

                            // Reserve right slot for close button
                            let text_max_w = (w - 64.0).max(40.0);
                            let text_color = if is_active || hovered {
                                p.text_primary
                            } else {
                                p.text_secondary
                            };
                            let font = if is_active {
                                fonts::semibold(12.8)
                            } else {
                                fonts::regular(12.8)
                            };
                            let galley =
                                ui.painter()
                                    .layout(title, font, text_color, text_max_w);
                            let clip = ui.clip_rect().intersect(Rect::from_min_max(
                                pos2(row_rect.left() + 34.0, row_rect.top()),
                                pos2(row_rect.right() - 28.0, row_rect.bottom()),
                            ));
                            let text_y = row_rect.center().y - galley.size().y * 0.5;
                            ui.painter()
                                .with_clip_rect(clip)
                                .galley(pos2(row_rect.left() + 36.0, text_y), galley, text_color);
                        }

                        // Close button hit area inside row
                        let show_close = match app.state.settings.tab_close_behavior {
                            TabCloseBehavior::Always => true,
                            TabCloseBehavior::Active => is_active || hovered,
                            TabCloseBehavior::Hover => hovered,
                        };
                        if show_close {
                            let close_rect = Rect::from_center_size(
                                pos2(row_rect.right() - 14.0, row_rect.center().y),
                                Vec2::splat(20.0),
                            );
                            let close_resp = ui.interact(
                                close_rect,
                                ui.id().with(("tab_close", id)),
                                Sense::click(),
                            );
                            if close_resp.hovered() {
                                ui.painter().rect_filled(
                                    close_rect,
                                    CornerRadius::same(5),
                                    p.chip,
                                );
                            }
                            let c_ic =
                                Rect::from_center_size(close_rect.center(), Vec2::splat(10.5));
                            draw_icon(
                                ui.painter(),
                                c_ic,
                                Icon::Close,
                                if close_resp.hovered() {
                                    p.text_primary
                                } else {
                                    p.text_muted
                                },
                            );
                            if close_resp.on_hover_cursor(CursorIcon::PointingHand).clicked() {
                                close_req = Some(id);
                            } else if row_resp.clicked() {
                                select_req = Some(id);
                            }
                        } else if row_resp.clicked() {
                            select_req = Some(id);
                        }

                        ui.add_space(2.0);
                    }

                    ui.add_space(8.0);

                    // Primary left-aligned navigation rows matching Fogser reference screenshot
                    let current_url = app.active_tab().url.clone();
                    let nav = [
                        (Icon::Home, "Home", "fogser://home", "fogser://newtab"),
                        (Icon::Download, "Downloads", "fogser://downloads", ""),
                        (Icon::Bookmark, "Bookmarks", "fogser://bookmarks", ""),
                        (Icon::Clock, "History", "fogser://history", ""),
                        (Icon::Puzzle, "Extensions", "fogser://extensions", ""),
                    ];
                    for (icon, label, route, alt_route) in nav {
                        let active = current_url == route
                            || (!alt_route.is_empty() && current_url == alt_route);
                        if nav_row(ui, icon, label, active, item_h, p).clicked() {
                            app.navigate_input(route, ctx);
                        }
                        ui.add_space(2.0);
                    }

                    ui.add_space(2.0);
                    if nav_row(ui, Icon::Plus, "New Tab", false, item_h, p).clicked() {
                        app.new_tab("fogser://newtab");
                    }
                });

            if let Some(id) = select_req {
                app.active_tab_id = id;
                let u = app.active_tab().url.clone();
                app.address_draft = u.clone();
                app.set_webview_visible(!is_internal_url(&u));
            }
            if let Some(id) = close_req {
                app.close_tab(id);
            }

            // Bottom footer pinned cleanly (Settings & Help)
            ui.with_layout(Layout::bottom_up(Align::LEFT), |ui| {
                ui.add_space(12.0);
                let current_url = app.active_tab().url.clone();
                for (icon, label, route) in [
                    (Icon::Help, "Help", "fogser://help"),
                    (Icon::Settings, "Settings", "fogser://settings"),
                ] {
                    let active = current_url == route;
                    if nav_row(ui, icon, label, active, item_h, p).clicked() {
                        app.navigate_input(route, ctx);
                    }
                    ui.add_space(2.0);
                }
                ui.add_space(6.0);
                hairline_divider(ui, p.border);
            });
        });

    // Single crisp 1px inner seam line instead of a 4-sided box border
    let panel_rect = inner.response.rect;
    let seam_x = match sidebar_pos {
        SidebarPosition::Left => panel_rect.right(),
        SidebarPosition::Right => panel_rect.left(),
    };
    ctx.layer_painter(egui::LayerId::new(
        egui::Order::Middle,
        egui::Id::new("fogser_sidebar_seam"),
    ))
    .line_segment(
        [pos2(seam_x, panel_rect.top()), pos2(seam_x, panel_rect.bottom())],
        Stroke::new(1.0, p.border),
    );
}
