use eframe::egui::{self, Align, CornerRadius, Frame, Layout, Margin, RichText, ScrollArea, Stroke};

use crate::app::FogserApp;
use crate::theme::Palette;
use crate::utils::domain_label;

pub fn render_history(app: &mut FogserApp, ui: &mut egui::Ui, ctx: &egui::Context, p: &Palette) {
    ScrollArea::vertical().show(ui, |ui| {
        ui.add_space(20.0);
        ui.horizontal(|ui| {
            ui.heading(RichText::new("History").color(p.text_primary));
            ui.with_layout(Layout::right_to_left(Align::Center), |ui| {
                if ui
                    .add(
                        egui::Button::new(
                            RichText::new("Clear browsing data")
                                .size(12.0)
                                .color(p.danger_fg),
                        )
                        .stroke(Stroke::new(1.0, p.danger_fg.linear_multiply(0.45))),
                    )
                    .clicked()
                {
                    app.state.history.clear();
                    app.persist();
                    app.notify("History dibersihkan");
                }
                ui.add(
                    egui::TextEdit::singleline(&mut app.history_filter)
                        .hint_text("Search history..."),
                );
            });
        });
        ui.add_space(14.0);

        let q = app.history_filter.to_ascii_lowercase();
        let mut open_url = None;
        let mut remove_id = None;

        if app.state.history.is_empty() {
            ui.label(RichText::new("No browsing history yet.").color(p.text_muted));
        } else {
            for entry in &app.state.history {
                if !q.is_empty()
                    && !entry.title.to_ascii_lowercase().contains(&q)
                    && !entry.url.to_ascii_lowercase().contains(&q)
                {
                    continue;
                }
                Frame::new()
                    .fill(p.surface)
                    .stroke(Stroke::new(1.0, p.border))
                    .corner_radius(CornerRadius::same(8))
                    .inner_margin(Margin::symmetric(14, 10))
                    .show(ui, |ui| {
                        ui.horizontal(|ui| {
                            ui.label(
                                RichText::new(&entry.timestamp)
                                    .size(11.5)
                                    .color(p.text_muted),
                            );
                            if ui
                                .link(RichText::new(&entry.title).color(p.text_primary))
                                .clicked()
                            {
                                open_url = Some(entry.url.clone());
                            }
                            ui.with_layout(Layout::right_to_left(Align::Center), |ui| {
                                if ui.button("×").clicked() {
                                    remove_id = Some(entry.id.clone());
                                }
                                ui.label(
                                    RichText::new(domain_label(&entry.url))
                                        .size(11.5)
                                        .color(p.text_muted),
                                );
                            });
                        });
                    });
                ui.add_space(6.0);
            }
        }

        if let Some(u) = open_url {
            app.navigate_input(&u, ctx);
        }
        if let Some(id) = remove_id {
            app.state.history.retain(|h| h.id != id);
            app.persist();
        }
    });
}

pub fn render_downloads(app: &mut FogserApp, ui: &mut egui::Ui, p: &Palette) {
    ScrollArea::vertical().show(ui, |ui| {
        ui.add_space(20.0);
        ui.horizontal(|ui| {
            ui.heading(RichText::new("Downloads").color(p.text_primary));
            ui.with_layout(Layout::right_to_left(Align::Center), |ui| {
                if ui.button("Clear all").clicked() {
                    app.state.downloads.clear();
                    app.persist();
                }
                ui.add(
                    egui::TextEdit::singleline(&mut app.downloads_filter)
                        .hint_text("Search downloads..."),
                );
            });
        });
        ui.add_space(14.0);
        if app.state.downloads.is_empty() {
            ui.label(RichText::new("No downloaded files yet.").color(p.text_muted));
        } else {
            let q = app.downloads_filter.to_ascii_lowercase();
            for item in &app.state.downloads {
                if !q.is_empty() && !item.file_name.to_ascii_lowercase().contains(&q) {
                    continue;
                }
                Frame::new()
                    .fill(p.surface)
                    .stroke(Stroke::new(1.0, p.border))
                    .corner_radius(CornerRadius::same(8))
                    .inner_margin(Margin::symmetric(14, 10))
                    .show(ui, |ui| {
                        ui.label(RichText::new(&item.file_name).strong().color(p.text_primary));
                        ui.label(
                            RichText::new(format!(
                                "{} · {} · {}",
                                item.source, item.status, item.timestamp
                            ))
                            .size(12.0)
                            .color(p.text_muted),
                        );
                    });
                ui.add_space(6.0);
            }
        }
    });
}

pub fn render_bookmarks(app: &mut FogserApp, ui: &mut egui::Ui, ctx: &egui::Context, p: &Palette) {
    ScrollArea::vertical().show(ui, |ui| {
        ui.add_space(20.0);
        ui.horizontal(|ui| {
            ui.heading(RichText::new("Bookmarks").color(p.text_primary));
            ui.with_layout(Layout::right_to_left(Align::Center), |ui| {
                if ui.button("+ Add Bookmark").clicked() {
                    app.add_bookmark_open = true;
                }
                ui.add(
                    egui::TextEdit::singleline(&mut app.bookmarks_filter)
                        .hint_text("Search bookmarks..."),
                );
            });
        });
        ui.add_space(12.0);
        ui.horizontal_wrapped(|ui| {
            for folder in [
                "All",
                "Bookmarks Bar",
                "Development",
                "Design Inspiration",
                "Other Bookmarks",
            ] {
                let active = app.bookmarks_folder == folder;
                if ui.selectable_label(active, folder).clicked() {
                    app.bookmarks_folder = folder.into();
                }
            }
        });
        ui.add_space(12.0);

        let q = app.bookmarks_filter.to_ascii_lowercase();
        let mut open_url = None;
        let mut remove_id = None;
        for bm in &app.state.bookmarks {
            if app.bookmarks_folder != "All" && bm.folder != app.bookmarks_folder {
                continue;
            }
            if !q.is_empty()
                && !bm.title.to_ascii_lowercase().contains(&q)
                && !bm.url.to_ascii_lowercase().contains(&q)
            {
                continue;
            }
            Frame::new()
                .fill(p.surface)
                .stroke(Stroke::new(1.0, p.border))
                .corner_radius(CornerRadius::same(8))
                .inner_margin(Margin::symmetric(14, 10))
                .show(ui, |ui| {
                    ui.horizontal(|ui| {
                        if ui
                            .link(RichText::new(&bm.title).color(p.text_primary))
                            .clicked()
                        {
                            open_url = Some(bm.url.clone());
                        }
                        ui.with_layout(Layout::right_to_left(Align::Center), |ui| {
                            if ui.button("×").clicked() {
                                remove_id = Some(bm.id.clone());
                            }
                            ui.label(RichText::new(&bm.folder).size(11.5).color(p.text_muted));
                        });
                    });
                });
            ui.add_space(6.0);
        }

        if app.state.bookmarks.is_empty() {
            ui.label(RichText::new("No bookmarks saved yet.").color(p.text_muted));
        }
        if let Some(u) = open_url {
            app.navigate_input(&u, ctx);
        }
        if let Some(id) = remove_id {
            app.state.bookmarks.retain(|b| b.id != id);
            app.persist();
        }
    });
}

pub fn render_extensions(app: &mut FogserApp, ui: &mut egui::Ui, p: &Palette) {
    ScrollArea::vertical().show(ui, |ui| {
        ui.add_space(20.0);
        ui.horizontal(|ui| {
            ui.heading(RichText::new("Extensions").color(p.text_primary));
            ui.with_layout(Layout::right_to_left(Align::Center), |ui| {
                if ui
                    .checkbox(&mut app.state.settings.developer_mode, "Developer mode")
                    .changed()
                {
                    app.persist();
                }
                if ui.button("Load unpacked").clicked() {
                    app.add_extension_open = true;
                }
                ui.add(
                    egui::TextEdit::singleline(&mut app.extensions_filter)
                        .hint_text("Search extensions..."),
                );
            });
        });
        ui.add_space(14.0);
        if app.state.extensions.is_empty() {
            ui.label(RichText::new("No extensions installed yet.").color(p.text_muted));
        } else {
            let mut changed = false;
            let mut remove_id = None;
            let q = app.extensions_filter.to_ascii_lowercase();
            for ext in &mut app.state.extensions {
                if !q.is_empty() && !ext.name.to_ascii_lowercase().contains(&q) {
                    continue;
                }
                Frame::new()
                    .fill(p.surface)
                    .stroke(Stroke::new(1.0, p.border))
                    .corner_radius(CornerRadius::same(10))
                    .inner_margin(Margin::same(14))
                    .show(ui, |ui| {
                        ui.horizontal(|ui| {
                            ui.label(
                                RichText::new(format!("{} · v{}", ext.name, ext.version))
                                    .strong()
                                    .color(p.text_primary),
                            );
                            ui.with_layout(Layout::right_to_left(Align::Center), |ui| {
                                if ui.checkbox(&mut ext.enabled, "Enabled").changed() {
                                    changed = true;
                                }
                                if ui.button("Remove").clicked() {
                                    remove_id = Some(ext.id.clone());
                                }
                            });
                        });
                        ui.label(
                            RichText::new(&ext.description)
                                .size(12.5)
                                .color(p.text_muted),
                        );
                    });
                ui.add_space(8.0);
            }
            if let Some(id) = remove_id {
                app.state.extensions.retain(|e| e.id != id);
                changed = true;
            }
            if changed {
                app.persist();
            }
        }
    });
}
