use eframe::egui::{
    self, vec2, Align, CornerRadius, CursorIcon, Frame, Layout, Margin, RichText, ScrollArea,
    Sense, Stroke, StrokeKind, Vec2,
};

use crate::app::FogserApp;
use crate::theme::Palette;
use crate::ui::icons::{
    card_frame, danger_button, draw_icon, hairline_divider, icon_button, primary_button,
    search_box, secondary_button, toggle_switch, Icon,
};
use crate::utils::{domain_label, is_search_url};

pub fn render_history(app: &mut FogserApp, ui: &mut egui::Ui, ctx: &egui::Context, p: &Palette) {
    ScrollArea::vertical().show(ui, |ui| {
        let max_w = (ui.available_width() - 48.0).clamp(320.0, 960.0);
        ui.vertical_centered(|ui| {
            ui.set_max_width(max_w);
            ui.with_layout(Layout::top_down(Align::LEFT), |ui| {
                ui.add_space(26.0);
                ui.horizontal_centered(|ui| {
                    ui.label(
                        RichText::new("History")
                            .size(24.0)
                            .strong()
                            .color(p.text_primary),
                    );
                    ui.with_layout(Layout::right_to_left(Align::Center), |ui| {
                        ui.spacing_mut().item_spacing.x = 10.0;
                        if danger_button(ui, "Clear browsing data", p).clicked() {
                            app.state.history.clear();
                            app.persist();
                            app.notify("Browsing history cleared");
                        }
                        search_box(
                            ui,
                            &mut app.history_filter,
                            "Search history...",
                            230.0,
                            30.0,
                            p,
                        );
                    });
                });

                ui.add_space(20.0);

                let q = app.history_filter.to_ascii_lowercase();
                let filtered: Vec<_> = app
                    .state
                    .history
                    .iter()
                    .filter(|entry| {
                        q.is_empty()
                            || entry.title.to_ascii_lowercase().contains(&q)
                            || entry.url.to_ascii_lowercase().contains(&q)
                    })
                    .cloned()
                    .collect();

                let mut open_url: Option<String> = None;
                let mut remove_id: Option<String> = None;

                if filtered.is_empty() {
                    empty_state_card(
                        ui,
                        Icon::Clock,
                        if app.state.history.is_empty() {
                            "No browsing history yet"
                        } else {
                            "No matching history entries"
                        },
                        "Websites you visit and Fogser searches will appear here.",
                        p,
                    );
                } else {
                    ui.label(
                        RichText::new(format!("Recent Activity · {}", filtered.len()))
                            .size(12.5)
                            .strong()
                            .color(p.text_muted),
                    );
                    ui.add_space(8.0);

                    Frame::new()
                        .fill(p.surface)
                        .stroke(Stroke::new(1.0, p.border))
                        .corner_radius(CornerRadius::same(12))
                        .inner_margin(Margin::symmetric(0, 4))
                        .show(ui, |ui| {
                            ui.set_width(ui.available_width());
                            for (i, entry) in filtered.iter().enumerate() {
                                if i > 0 {
                                    hairline_divider(ui, p.border);
                                }
                                Frame::new()
                                    .inner_margin(Margin::symmetric(16, 10))
                                    .show(ui, |ui| {
                                        ui.horizontal_centered(|ui| {
                                            ui.spacing_mut().item_spacing.x = 12.0;
                                            ui.allocate_ui(vec2(138.0, 20.0), |ui| {
                                                ui.label(
                                                    RichText::new(&entry.timestamp)
                                                        .size(11.5)
                                                        .color(p.text_muted),
                                                );
                                            });

                                            let (ic_r, _) = ui.allocate_exact_size(
                                                Vec2::splat(26.0),
                                                Sense::hover(),
                                            );
                                            ui.painter().rect_filled(
                                                ic_r,
                                                CornerRadius::same(6),
                                                p.chip,
                                            );
                                            draw_icon(
                                                ui.painter(),
                                                ic_r.shrink(5.5),
                                                if is_search_url(&entry.url) {
                                                    Icon::Search
                                                } else {
                                                    Icon::Globe
                                                },
                                                p.text_secondary,
                                            );

                                            let title_btn = ui
                                                .add(
                                                    egui::Button::new(
                                                        RichText::new(&entry.title)
                                                            .size(13.0)
                                                            .color(p.text_primary),
                                                    )
                                                    .frame(false)
                                                    .truncate(),
                                                )
                                                .on_hover_cursor(CursorIcon::PointingHand);
                                            if title_btn.clicked() {
                                                open_url = Some(entry.url.clone());
                                            }

                                            ui.with_layout(
                                                Layout::right_to_left(Align::Center),
                                                |ui| {
                                                    if icon_button(
                                                        ui,
                                                        Icon::Trash,
                                                        26.0,
                                                        13.5,
                                                        true,
                                                        false,
                                                        p,
                                                        "Remove",
                                                    )
                                                    .clicked()
                                                    {
                                                        remove_id = Some(entry.id.clone());
                                                    }
                                                    ui.label(
                                                        RichText::new(domain_label(&entry.url))
                                                            .size(11.5)
                                                            .color(p.text_muted),
                                                    );
                                                },
                                            );
                                        });
                                    });
                            }
                        });
                }

                ui.add_space(32.0);
                if let Some(u) = open_url {
                    app.navigate_input(&u, ctx);
                }
                if let Some(id) = remove_id {
                    app.state.history.retain(|h| h.id != id);
                    app.persist();
                }
            });
        });
    });
}

pub fn render_downloads(app: &mut FogserApp, ui: &mut egui::Ui, p: &Palette) {
    ScrollArea::vertical().show(ui, |ui| {
        let max_w = (ui.available_width() - 48.0).clamp(320.0, 960.0);
        ui.vertical_centered(|ui| {
            ui.set_max_width(max_w);
            ui.with_layout(Layout::top_down(Align::LEFT), |ui| {
                ui.add_space(26.0);
                ui.horizontal_centered(|ui| {
                    ui.label(
                        RichText::new("Downloads")
                            .size(24.0)
                            .strong()
                            .color(p.text_primary),
                    );
                    ui.with_layout(Layout::right_to_left(Align::Center), |ui| {
                        ui.spacing_mut().item_spacing.x = 10.0;
                        if secondary_button(ui, "Clear all", p).clicked()
                            && !app.state.downloads.is_empty()
                        {
                            app.state.downloads.clear();
                            app.persist();
                            app.notify("Downloads list cleared");
                        }
                        search_box(
                            ui,
                            &mut app.downloads_filter,
                            "Search downloads...",
                            230.0,
                            30.0,
                            p,
                        );
                    });
                });

                ui.add_space(20.0);
                let q = app.downloads_filter.to_ascii_lowercase();
                let filtered: Vec<_> = app
                    .state
                    .downloads
                    .iter()
                    .filter(|d| q.is_empty() || d.file_name.to_ascii_lowercase().contains(&q))
                    .cloned()
                    .collect();

                if filtered.is_empty() {
                    empty_state_card(
                        ui,
                        Icon::Download,
                        "No downloaded files yet",
                        "Files you download through Fogser will appear here.",
                        p,
                    );
                } else {
                    for item in filtered {
                        card_frame(p, 16, 10).show(ui, |ui| {
                            ui.set_width(ui.available_width());
                            ui.horizontal_centered(|ui| {
                                ui.spacing_mut().item_spacing.x = 14.0;
                                let (ic_r, _) =
                                    ui.allocate_exact_size(Vec2::splat(36.0), Sense::hover());
                                ui.painter()
                                    .rect_filled(ic_r, CornerRadius::same(8), p.chip);
                                draw_icon(
                                    ui.painter(),
                                    ic_r.shrink(9.0),
                                    Icon::Download,
                                    p.text_primary,
                                );
                                ui.vertical(|ui| {
                                    ui.label(
                                        RichText::new(&item.file_name)
                                            .size(13.5)
                                            .strong()
                                            .color(p.text_primary),
                                    );
                                    ui.label(
                                        RichText::new(format!(
                                            "{} · {} · {}",
                                            item.source, item.status, item.timestamp
                                        ))
                                        .size(12.0)
                                        .color(p.text_muted),
                                    );
                                });
                            });
                        });
                        ui.add_space(8.0);
                    }
                }
                ui.add_space(32.0);
            });
        });
    });
}

pub fn render_bookmarks(app: &mut FogserApp, ui: &mut egui::Ui, ctx: &egui::Context, p: &Palette) {
    let folders = [
        "Bookmarks Bar",
        "Development",
        "Design Inspiration",
        "Other Bookmarks",
    ];

    ScrollArea::vertical().show(ui, |ui| {
        let max_w = (ui.available_width() - 48.0).clamp(320.0, 960.0);
        ui.vertical_centered(|ui| {
            ui.set_max_width(max_w);
            ui.with_layout(Layout::top_down(Align::LEFT), |ui| {
                ui.add_space(26.0);
                ui.horizontal_centered(|ui| {
                    ui.label(
                        RichText::new("Bookmarks")
                            .size(24.0)
                            .strong()
                            .color(p.text_primary),
                    );
                    ui.with_layout(Layout::right_to_left(Align::Center), |ui| {
                        ui.spacing_mut().item_spacing.x = 10.0;
                        if primary_button(ui, "+ Add Bookmark", p).clicked() {
                            app.add_bookmark_open = true;
                            app.set_webview_visible(false);
                        }
                        search_box(
                            ui,
                            &mut app.bookmarks_filter,
                            "Search bookmarks...",
                            230.0,
                            30.0,
                            p,
                        );
                    });
                });

                ui.add_space(18.0);

                // Folder summary cards row with real counts
                let card_gap = 12.0;
                let card_w = ((ui.available_width() - card_gap * 3.0) / 4.0).max(120.0);
                ui.horizontal(|ui| {
                    ui.spacing_mut().item_spacing.x = card_gap;
                    for folder in folders {
                        let count = app
                            .state
                            .bookmarks
                            .iter()
                            .filter(|b| b.folder == folder)
                            .count();
                        let active = app.bookmarks_folder == folder;
                        let (rect, resp) =
                            ui.allocate_exact_size(vec2(card_w, 72.0), Sense::click());
                        let bg = if active {
                            p.active_tab
                        } else if resp.hovered() {
                            p.surface_hover
                        } else {
                            p.surface
                        };
                        let bc = if active || resp.hovered() {
                            p.border_strong
                        } else {
                            p.border
                        };
                        if ui.is_rect_visible(rect) {
                            ui.painter()
                                .rect_filled(rect, CornerRadius::same(10), bg);
                            ui.painter().rect_stroke(
                                rect,
                                CornerRadius::same(10),
                                Stroke::new(1.0, bc),
                                StrokeKind::Inside,
                            );
                            let ic_r = egui::Rect::from_min_size(
                                egui::pos2(rect.left() + 14.0, rect.top() + 14.0),
                                Vec2::splat(16.0),
                            );
                            draw_icon(
                                ui.painter(),
                                ic_r,
                                Icon::Folder,
                                if active { p.accent } else { p.text_secondary },
                            );
                            ui.painter().text(
                                egui::pos2(rect.left() + 14.0, rect.top() + 44.0),
                                egui::Align2::LEFT_CENTER,
                                folder,
                                egui::FontId::proportional(12.5),
                                p.text_primary,
                            );
                            ui.painter().text(
                                egui::pos2(rect.right() - 14.0, rect.top() + 22.0),
                                egui::Align2::RIGHT_CENTER,
                                count.to_string(),
                                egui::FontId::proportional(12.0),
                                p.text_muted,
                            );
                        }
                        if resp.on_hover_cursor(CursorIcon::PointingHand).clicked() {
                            app.bookmarks_folder = if active {
                                "All".into()
                            } else {
                                folder.into()
                            };
                        }
                    }
                });

                ui.add_space(16.0);

                // Filter chip strip
                ui.horizontal_wrapped(|ui| {
                    ui.spacing_mut().item_spacing.x = 6.0;
                    for folder in [
                        "All",
                        "Bookmarks Bar",
                        "Development",
                        "Design Inspiration",
                        "Other Bookmarks",
                    ] {
                        let active = app.bookmarks_folder == folder;
                        let resp = ui
                            .add(
                                egui::Button::new(RichText::new(folder).size(12.0).color(
                                    if active { p.btn_fg } else { p.text_secondary },
                                ))
                                .fill(if active { p.btn_bg } else { p.chip })
                                .corner_radius(CornerRadius::same(6)),
                            )
                            .on_hover_cursor(CursorIcon::PointingHand);
                        if resp.clicked() {
                            app.bookmarks_folder = folder.into();
                        }
                    }
                });

                ui.add_space(14.0);

                let q = app.bookmarks_filter.to_ascii_lowercase();
                let filtered: Vec<_> = app
                    .state
                    .bookmarks
                    .iter()
                    .filter(|bm| {
                        (app.bookmarks_folder == "All" || bm.folder == app.bookmarks_folder)
                            && (q.is_empty()
                                || bm.title.to_ascii_lowercase().contains(&q)
                                || bm.url.to_ascii_lowercase().contains(&q))
                    })
                    .cloned()
                    .collect();

                let mut open_url: Option<String> = None;
                let mut remove_id: Option<String> = None;

                if filtered.is_empty() {
                    empty_state_card(
                        ui,
                        Icon::Bookmark,
                        "No bookmarks saved yet",
                        "Click the star icon in the address bar or + Add Bookmark to save sites.",
                        p,
                    );
                } else {
                    Frame::new()
                        .fill(p.surface)
                        .stroke(Stroke::new(1.0, p.border))
                        .corner_radius(CornerRadius::same(12))
                        .inner_margin(Margin::symmetric(0, 4))
                        .show(ui, |ui| {
                            ui.set_width(ui.available_width());
                            for (i, bm) in filtered.iter().enumerate() {
                                if i > 0 {
                                    hairline_divider(ui, p.border);
                                }
                                Frame::new()
                                    .inner_margin(Margin::symmetric(16, 10))
                                    .show(ui, |ui| {
                                        ui.horizontal_centered(|ui| {
                                            ui.spacing_mut().item_spacing.x = 12.0;
                                            let (ic_r, _) = ui.allocate_exact_size(
                                                Vec2::splat(26.0),
                                                Sense::hover(),
                                            );
                                            ui.painter().rect_filled(
                                                ic_r,
                                                CornerRadius::same(6),
                                                p.chip,
                                            );
                                            draw_icon(
                                                ui.painter(),
                                                ic_r.shrink(5.5),
                                                Icon::Bookmark,
                                                p.text_secondary,
                                            );
                                            ui.vertical(|ui| {
                                                let link = ui
                                                    .add(
                                                        egui::Button::new(
                                                            RichText::new(&bm.title)
                                                                .size(13.0)
                                                                .color(p.text_primary),
                                                        )
                                                        .frame(false),
                                                    )
                                                    .on_hover_cursor(CursorIcon::PointingHand);
                                                if link.clicked() {
                                                    open_url = Some(bm.url.clone());
                                                }
                                                ui.label(
                                                    RichText::new(domain_label(&bm.url))
                                                        .size(11.5)
                                                        .color(p.text_muted),
                                                );
                                            });
                                            ui.with_layout(
                                                Layout::right_to_left(Align::Center),
                                                |ui| {
                                                    if icon_button(
                                                        ui,
                                                        Icon::Trash,
                                                        26.0,
                                                        13.5,
                                                        true,
                                                        false,
                                                        p,
                                                        "Delete bookmark",
                                                    )
                                                    .clicked()
                                                    {
                                                        remove_id = Some(bm.id.clone());
                                                    }
                                                    Frame::new()
                                                        .fill(p.chip)
                                                        .corner_radius(CornerRadius::same(5))
                                                        .inner_margin(Margin::symmetric(8, 3))
                                                        .show(ui, |ui| {
                                                            ui.label(
                                                                RichText::new(&bm.folder)
                                                                    .size(11.0)
                                                                    .color(p.text_secondary),
                                                            );
                                                        });
                                                },
                                            );
                                        });
                                    });
                            }
                        });
                }

                ui.add_space(32.0);
                if let Some(u) = open_url {
                    app.navigate_input(&u, ctx);
                }
                if let Some(id) = remove_id {
                    app.state.bookmarks.retain(|b| b.id != id);
                    app.persist();
                }
            });
        });
    });
}

pub fn render_extensions(app: &mut FogserApp, ui: &mut egui::Ui, p: &Palette) {
    ScrollArea::vertical().show(ui, |ui| {
        let max_w = (ui.available_width() - 48.0).clamp(320.0, 980.0);
        ui.vertical_centered(|ui| {
            ui.set_max_width(max_w);
            ui.with_layout(Layout::top_down(Align::LEFT), |ui| {
                ui.add_space(26.0);
                ui.horizontal_centered(|ui| {
                    ui.label(
                        RichText::new("Extensions")
                            .size(24.0)
                            .strong()
                            .color(p.text_primary),
                    );
                    ui.with_layout(Layout::right_to_left(Align::Center), |ui| {
                        ui.spacing_mut().item_spacing.x = 10.0;
                        if toggle_switch(ui, &mut app.state.settings.developer_mode, p).changed() {
                            app.persist();
                        }
                        ui.label(
                            RichText::new("Developer mode")
                                .size(12.5)
                                .color(p.text_secondary),
                        );
                        if secondary_button(ui, "Load unpacked", p).clicked() {
                            app.add_extension_open = true;
                            app.set_webview_visible(false);
                        }
                        search_box(
                            ui,
                            &mut app.extensions_filter,
                            "Search extensions...",
                            210.0,
                            30.0,
                            p,
                        );
                    });
                });

                ui.add_space(20.0);

                if app.state.extensions.is_empty() {
                    empty_state_card(
                        ui,
                        Icon::Puzzle,
                        "No extensions installed yet",
                        "Click Load unpacked to add a local extension.",
                        p,
                    );
                } else {
                    let mut changed = false;
                    let mut remove_id: Option<String> = None;
                    let q = app.extensions_filter.to_ascii_lowercase();
                    let visible_indices: Vec<usize> = app
                        .state
                        .extensions
                        .iter()
                        .enumerate()
                        .filter(|(_, e)| {
                            q.is_empty()
                                || e.name.to_ascii_lowercase().contains(&q)
                                || e.description.to_ascii_lowercase().contains(&q)
                        })
                        .map(|(i, _)| i)
                        .collect();

                    let cols = if ui.available_width() >= 680.0 { 2 } else { 1 };
                    let gap = 14.0;
                    let card_w = ((ui.available_width() - gap * (cols - 1) as f32) / cols as f32)
                        .max(240.0);

                    for chunk in visible_indices.chunks(cols) {
                        ui.horizontal_top(|ui| {
                            ui.spacing_mut().item_spacing.x = gap;
                            for &idx in chunk {
                                let ext = &mut app.state.extensions[idx];
                                ui.allocate_ui(vec2(card_w, 0.0), |ui| {
                                    card_frame(p, 16, 12).show(ui, |ui| {
                                        ui.set_width((card_w - 32.0).max(180.0));
                                        ui.horizontal_top(|ui| {
                                            let (ic_r, _) = ui.allocate_exact_size(
                                                Vec2::splat(38.0),
                                                Sense::hover(),
                                            );
                                            ui.painter().rect_filled(
                                                ic_r,
                                                CornerRadius::same(9),
                                                p.chip,
                                            );
                                            draw_icon(
                                                ui.painter(),
                                                ic_r.shrink(9.0),
                                                Icon::Puzzle,
                                                if ext.enabled {
                                                    p.text_primary
                                                } else {
                                                    p.text_muted
                                                },
                                            );
                                            ui.add_space(4.0);
                                            ui.vertical(|ui| {
                                                ui.horizontal(|ui| {
                                                    ui.label(
                                                        RichText::new(&ext.name)
                                                            .size(14.0)
                                                            .strong()
                                                            .color(p.text_primary),
                                                    );
                                                    ui.label(
                                                        RichText::new(format!("v{}", ext.version))
                                                            .size(11.5)
                                                            .color(p.text_muted),
                                                    );
                                                });
                                                ui.add_space(3.0);
                                                ui.label(
                                                    RichText::new(&ext.description)
                                                        .size(12.2)
                                                        .color(p.text_muted),
                                                );
                                            });
                                        });

                                        ui.add_space(12.0);
                                        hairline_divider(ui, p.border);
                                        ui.add_space(10.0);

                                        ui.horizontal_centered(|ui| {
                                            if danger_button(ui, "Remove", p).clicked() {
                                                remove_id = Some(ext.id.clone());
                                            }
                                            ui.with_layout(
                                                Layout::right_to_left(Align::Center),
                                                |ui| {
                                                    if toggle_switch(ui, &mut ext.enabled, p)
                                                        .changed()
                                                    {
                                                        changed = true;
                                                    }
                                                    ui.label(
                                                        RichText::new(if ext.enabled {
                                                            "Enabled"
                                                        } else {
                                                            "Disabled"
                                                        })
                                                        .size(11.5)
                                                        .color(p.text_muted),
                                                    );
                                                },
                                            );
                                        });
                                    });
                                });
                            }
                        });
                        ui.add_space(gap);
                    }

                    if let Some(id) = remove_id {
                        app.state.extensions.retain(|e| e.id != id);
                        changed = true;
                    }
                    if changed {
                        app.persist();
                    }
                }
                ui.add_space(32.0);
            });
        });
    });
}

fn empty_state_card(
    ui: &mut egui::Ui,
    icon: Icon,
    title: &str,
    subtitle: &str,
    p: &Palette,
) {
    card_frame(p, 36, 12).show(ui, |ui| {
        ui.set_width(ui.available_width());
        ui.vertical_centered(|ui| {
            let (ic_r, _) = ui.allocate_exact_size(Vec2::splat(44.0), Sense::hover());
            ui.painter()
                .rect_filled(ic_r, CornerRadius::same(12), p.chip);
            draw_icon(ui.painter(), ic_r.shrink(11.0), icon, p.text_muted);
            ui.add_space(12.0);
            ui.label(
                RichText::new(title)
                    .size(15.0)
                    .strong()
                    .color(p.text_primary),
            );
            ui.add_space(4.0);
            ui.label(RichText::new(subtitle).size(12.5).color(p.text_muted));
        });
    });
}
