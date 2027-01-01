use eframe::egui::{self, Align, Color32, CornerRadius, Frame, Layout, Margin, RichText, ScrollArea, Stroke, Vec2};

use crate::app::FogserApp;
use crate::models::{SidebarPosition, TabCloseBehavior};
use crate::theme::Palette;
use crate::utils::is_internal_url;

pub fn render(app: &mut FogserApp, ctx: &egui::Context, p: &Palette) {
    let bar_h = if app.state.settings.compact_mode { 42.0 } else { 52.0 };
    let item_h = if app.state.settings.compact_mode { 30.0 } else { 36.0 };

    let side_panel = match app.state.settings.sidebar_position {
        SidebarPosition::Left => egui::SidePanel::left("fogser_sidebar"),
        SidebarPosition::Right => egui::SidePanel::right("fogser_sidebar"),
    };

    side_panel
        .exact_width(220.0)
        .resizable(false)
        .frame(
            Frame::new()
                .fill(p.sidebar)
                .stroke(Stroke::new(1.0, p.border))
                .inner_margin(Margin::symmetric(10, 0)),
        )
        .show(ctx, |ui| {
            ui.allocate_ui_with_layout(
                Vec2::new(ui.available_width(), bar_h),
                Layout::left_to_right(Align::Center),
                |ui| {
                    let brand = ui.add(
                        egui::Button::new(
                            RichText::new("F  Fogser")
                                .size(15.0)
                                .strong()
                                .color(p.text_primary),
                        )
                        .frame(false),
                    );
                    if brand.clicked() {
                        app.navigate_input("fogser://newtab", ctx);
                    }
                },
            );
            ui.separator();
            ui.add_space(6.0);

            let tab_ids: Vec<(u64, String)> = app
                .tabs
                .iter()
                .map(|t| (t.id, t.title.clone()))
                .collect();
            let mut close_req = None;
            let mut select_req = None;

            let footer_reserve = item_h * 2.0 + 34.0;
            ScrollArea::vertical()
                .id_salt("tabs_scroll")
                .max_height((ui.available_height() - footer_reserve).max(120.0))
                .show(ui, |ui| {
                    for (id, title) in tab_ids {
                        let is_active = id == app.active_tab_id;
                        let bg = if is_active { p.active_tab } else { Color32::TRANSPARENT };
                        Frame::new()
                            .fill(bg)
                            .corner_radius(CornerRadius::same(7))
                            .inner_margin(Margin::symmetric(8, 0))
                            .show(ui, |ui| {
                                ui.set_height(item_h);
                                ui.horizontal_centered(|ui| {
                                    let label_btn = ui.add_sized(
                                        Vec2::new(ui.available_width() - 22.0, item_h - 4.0),
                                        egui::Button::new(
                                            RichText::new(title).size(13.0).color(if is_active {
                                                p.text_primary
                                            } else {
                                                p.text_muted
                                            }),
                                        )
                                        .frame(false)
                                        .truncate(),
                                    );
                                    if label_btn.clicked() {
                                        select_req = Some(id);
                                    }

                                    let show_close = match app.state.settings.tab_close_behavior {
                                        TabCloseBehavior::Always => true,
                                        TabCloseBehavior::Active => {
                                            is_active || ui.rect_contains_pointer(ui.max_rect())
                                        }
                                        TabCloseBehavior::Hover => {
                                            ui.rect_contains_pointer(ui.max_rect())
                                        }
                                    };
                                    if show_close
                                        && ui
                                            .add(
                                                egui::Button::new(
                                                    RichText::new("×").size(14.0).color(p.text_muted),
                                                )
                                                .frame(false),
                                            )
                                            .clicked()
                                    {
                                        close_req = Some(id);
                                    }
                                });
                            });
                        ui.add_space(2.0);
                    }

                    ui.add_space(10.0);
                    let nav = [
                        ("Home", "fogser://home"),
                        ("Downloads", "fogser://downloads"),
                        ("Bookmarks", "fogser://bookmarks"),
                        ("History", "fogser://history"),
                        ("Extensions", "fogser://extensions"),
                    ];
                    let current_url = app.active_tab().url.clone();
                    for (label, route) in nav {
                        let active = current_url == route;
                        let btn = egui::Button::new(
                            RichText::new(label)
                                .size(13.0)
                                .color(if active { p.text_primary } else { p.text_muted }),
                        )
                        .fill(if active { p.chip } else { Color32::TRANSPARENT })
                        .corner_radius(CornerRadius::same(7))
                        .min_size(Vec2::new(ui.available_width(), item_h));
                        if ui.add(btn).clicked() {
                            app.navigate_input(route, ctx);
                        }
                        ui.add_space(2.0);
                    }

                    if ui
                        .add(
                            egui::Button::new(
                                RichText::new("+  New Tab").size(13.0).color(p.text_muted),
                            )
                            .fill(Color32::TRANSPARENT)
                            .corner_radius(CornerRadius::same(7))
                            .min_size(Vec2::new(ui.available_width(), item_h)),
                        )
                        .clicked()
                    {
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

            ui.with_layout(Layout::bottom_up(Align::LEFT), |ui| {
                ui.add_space(10.0);
                let current_url = app.active_tab().url.clone();
                for (label, route) in [
                    ("Help", "fogser://help"),
                    ("Settings", "fogser://settings"),
                ] {
                    let active = current_url == route;
                    if ui
                        .add(
                            egui::Button::new(
                                RichText::new(label).size(13.0).color(if active {
                                    p.text_primary
                                } else {
                                    p.text_muted
                                }),
                            )
                            .fill(if active { p.chip } else { Color32::TRANSPARENT })
                            .corner_radius(CornerRadius::same(7))
                            .min_size(Vec2::new(ui.available_width(), item_h)),
                        )
                        .clicked()
                    {
                        app.navigate_input(route, ctx);
                    }
                    ui.add_space(2.0);
                }
                ui.separator();
            });
        });
}
