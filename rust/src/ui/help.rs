use eframe::egui::{
    self, Align, CornerRadius, Layout, RichText, ScrollArea, Sense, Vec2,
};

use crate::app::FogserApp;
use crate::theme::Palette;
use crate::ui::icons::{card_frame, draw_icon, search_box, Icon};

pub fn render(app: &mut FogserApp, ui: &mut egui::Ui, p: &Palette) {
    ScrollArea::vertical().show(ui, |ui| {
        let max_w = (ui.available_width() - 48.0).clamp(320.0, 860.0);
        ui.vertical_centered(|ui| {
            ui.set_max_width(max_w);
            ui.with_layout(Layout::top_down(Align::LEFT), |ui| {
                ui.add_space(26.0);
                ui.horizontal_centered(|ui| {
                    ui.label(
                        RichText::new("Help & Documentation")
                            .size(24.0)
                            .strong()
                            .color(p.text_primary),
                    );
                    ui.with_layout(Layout::right_to_left(Align::Center), |ui| {
                        search_box(
                            ui,
                            &mut app.help_search,
                            "Search help articles...",
                            240.0,
                            30.0,
                            p,
                        );
                    });
                });

                ui.add_space(6.0);
                ui.label(
                    RichText::new("Quick answers on search, privacy, themes, and keyboard shortcuts.")
                        .size(13.0)
                        .color(p.text_muted),
                );
                ui.add_space(20.0);

                let docs = [
                    (
                        Icon::Search,
                        "Fogser Search",
                        "Type keywords directly in the address bar or Home search box and press Enter. Fogser fetches ranked results privately and marks boosted domains with the RHDev Verified badge.",
                    ),
                    (
                        Icon::Globe,
                        "Opening Websites",
                        "Enter any address starting with https:// or http:// and press Enter, or click any result title in Fogser Search to load the website directly in the browser viewport.",
                    ),
                    (
                        Icon::Sparkles,
                        "Themes & Appearance",
                        "Open Settings → Appearance to choose Light, Dark, or System mode, switch between 7 surface palettes, pick an accent color, adjust font size, or move the sidebar.",
                    ),
                    (
                        Icon::Sliders,
                        "Keyboard Shortcuts",
                        "Ctrl+T (New Tab) · Ctrl+W (Close Tab) · Ctrl+L (Focus Address Bar) · Ctrl+R (Reload) · Enter (Search or Navigate).",
                    ),
                    (
                        Icon::User,
                        "Profile & Local Storage",
                        "Click the avatar icon in the top-right corner to sign in locally with Google, GitHub, or Email. Your bookmarks, history, shortcuts, and settings stay saved on your device.",
                    ),
                ];

                let q = app.help_search.trim().to_ascii_lowercase();
                for (icon, title, body) in docs {
                    if !q.is_empty()
                        && !title.to_ascii_lowercase().contains(&q)
                        && !body.to_ascii_lowercase().contains(&q)
                    {
                        continue;
                    }
                    card_frame(p, 18, 12).show(ui, |ui| {
                        ui.set_width(ui.available_width());
                        ui.horizontal_top(|ui| {
                            let (ic_r, _) =
                                ui.allocate_exact_size(Vec2::splat(36.0), Sense::hover());
                            ui.painter()
                                .rect_filled(ic_r, CornerRadius::same(9), p.chip);
                            draw_icon(ui.painter(), ic_r.shrink(9.0), icon, p.text_primary);
                            ui.add_space(8.0);
                            ui.vertical(|ui| {
                                ui.label(
                                    RichText::new(title)
                                        .size(14.5)
                                        .strong()
                                        .color(p.text_primary),
                                );
                                ui.add_space(4.0);
                                ui.label(
                                    RichText::new(body)
                                        .size(12.8)
                                        .color(p.text_secondary),
                                );
                            });
                        });
                    });
                    ui.add_space(10.0);
                }

                ui.add_space(32.0);
            });
        });
    });
}
