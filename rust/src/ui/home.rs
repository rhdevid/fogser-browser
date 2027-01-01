use chrono::Local;
use eframe::egui::{self, Align, CornerRadius, Frame, Layout, Margin, RichText, Sense, Stroke, Vec2};

use crate::app::FogserApp;
use crate::theme::Palette;
use crate::utils::domain_label;

pub fn render(app: &mut FogserApp, ui: &mut egui::Ui, ctx: &egui::Context, p: &Palette) {
    let user = app
        .state
        .auth_user
        .as_ref()
        .map(|u| u.name.clone())
        .unwrap_or_else(|| app.state.settings.user_name.clone());
    let clock = Local::now().format("%I:%M %p · %a, %b %d").to_string();

    ui.vertical_centered(|ui| {
        ui.add_space((ui.available_height() * 0.16).max(36.0));
        ui.label(
            RichText::new(format!("Welcome back, {user}"))
                .size(30.0)
                .strong()
                .color(p.text_primary),
        );
        ui.add_space(6.0);
        ui.label(RichText::new(clock).size(13.0).color(p.text_muted));
        ui.add_space(24.0);

        // Search bar Fogser di atas shortcut
        let search_w = ui.available_width().min(540.0);
        Frame::new()
            .fill(p.input)
            .stroke(Stroke::new(1.0, p.border))
            .corner_radius(CornerRadius::same(10))
            .inner_margin(Margin::symmetric(14, 6))
            .show(ui, |ui| {
                ui.set_width(search_w);
                ui.horizontal(|ui| {
                    ui.label(RichText::new("⌕").size(16.0).color(p.text_muted));
                    let edit = ui.add_sized(
                        Vec2::new((search_w - 104.0).max(120.0), 28.0),
                        egui::TextEdit::singleline(&mut app.home_search_draft)
                            .frame(false)
                            .hint_text("Search with Fogser or enter URL..."),
                    );
                    let submit_enter =
                        edit.lost_focus() && ui.input(|i| i.key_pressed(egui::Key::Enter));
                    let submit_btn = ui
                        .add(
                            egui::Button::new(
                                RichText::new("Search")
                                    .size(12.0)
                                    .strong()
                                    .color(p.btn_fg),
                            )
                            .fill(p.btn_bg)
                            .corner_radius(CornerRadius::same(6))
                            .min_size(Vec2::new(66.0, 28.0)),
                        )
                        .clicked();
                    if (submit_enter || submit_btn) && !app.home_search_draft.trim().is_empty() {
                        let q = app.home_search_draft.clone();
                        app.navigate_input(&q, ctx);
                    }
                });
            });

        ui.add_space(28.0);

        // Grid Shortcut + tombol "+ Add Shortcut"
        let shortcuts = app.state.shortcuts.clone();
        let mut open_req = None;
        let mut remove_req = None;

        ui.horizontal_wrapped(|ui| {
            ui.set_max_width(720.0);
            ui.spacing_mut().item_spacing = Vec2::new(14.0, 14.0);

            for sc in &shortcuts {
                Frame::new()
                    .fill(p.surface)
                    .stroke(Stroke::new(1.0, p.border))
                    .corner_radius(CornerRadius::same(12))
                    .inner_margin(Margin::same(14))
                    .show(ui, |ui| {
                        ui.set_min_size(Vec2::new(182.0, 96.0));
                        ui.vertical_centered(|ui| {
                            ui.with_layout(Layout::right_to_left(Align::Min), |ui| {
                                if ui
                                    .add(
                                        egui::Button::new(
                                            RichText::new("×").size(12.0).color(p.text_muted),
                                        )
                                        .frame(false),
                                    )
                                    .clicked()
                                {
                                    remove_req = Some(sc.id.clone());
                                }
                            });
                            let resp = ui.add(
                                egui::Button::new(
                                    RichText::new(&sc.name)
                                        .size(13.5)
                                        .strong()
                                        .color(p.text_primary),
                                )
                                .frame(false),
                            );
                            ui.label(
                                RichText::new(domain_label(&sc.url))
                                    .size(11.5)
                                    .color(p.text_muted),
                            );
                            if resp.clicked() {
                                open_req = Some(sc.url.clone());
                            }
                        });
                    });
            }

            let add_resp = Frame::new()
                .fill(p.surface)
                .stroke(Stroke::new(1.0, p.border))
                .corner_radius(CornerRadius::same(12))
                .inner_margin(Margin::same(14))
                .show(ui, |ui| {
                    ui.set_min_size(Vec2::new(182.0, 96.0));
                    ui.vertical_centered(|ui| {
                        ui.add_space(16.0);
                        ui.label(RichText::new("+").size(24.0).color(p.text_secondary));
                        ui.label(
                            RichText::new("Add Shortcut")
                                .size(13.0)
                                .color(p.text_secondary),
                        );
                    });
                })
                .response
                .interact(Sense::click());

            if add_resp.clicked() {
                app.add_shortcut_open = true;
                app.set_webview_visible(false);
            }
        });

        if let Some(u) = open_req {
            app.navigate_input(&u, ctx);
        }
        if let Some(id) = remove_req {
            app.state.shortcuts.retain(|s| s.id != id);
            app.persist();
        }
    });
}
