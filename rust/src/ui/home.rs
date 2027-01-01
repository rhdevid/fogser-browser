use chrono::Local;
use eframe::egui::{
    self, pos2, vec2, Align2, Color32, CornerRadius, CursorIcon, FontId, Frame, Margin, Rect,
    RichText, ScrollArea, Sense, Stroke, StrokeKind, Vec2,
};

use crate::app::FogserApp;
use crate::fonts;
use crate::theme::Palette;
use crate::ui::icons::{draw_icon, draw_logo_mark, icon_button, Icon};
use crate::utils::domain_label;

pub fn render(app: &mut FogserApp, ui: &mut egui::Ui, ctx: &egui::Context, p: &Palette) {
    let user = app
        .state
        .auth_user
        .as_ref()
        .map(|u| u.name.clone())
        .unwrap_or_else(|| app.state.settings.user_name.clone());
    let clock = Local::now().format("%I:%M %p · %a, %b %d").to_string();

    ScrollArea::vertical().show(ui, |ui| {
        ui.vertical_centered(|ui| {
            let top_space = (ui.available_height() * 0.12).clamp(32.0, 96.0);
            ui.add_space(top_space);

            // Official Fogser mark badge above greeting
            let (badge_rect, _) = ui.allocate_exact_size(Vec2::splat(56.0), Sense::hover());
            if ui.is_rect_visible(badge_rect) {
                ui.painter()
                    .rect_filled(badge_rect, CornerRadius::same(14), p.surface);
                ui.painter().rect_stroke(
                    badge_rect,
                    CornerRadius::same(14),
                    Stroke::new(1.0, p.border_strong),
                    StrokeKind::Inside,
                );
                let logo_r = badge_rect.shrink(11.0);
                draw_logo_mark(ui.painter(), logo_r, p.text_primary, app.logo_tex.as_ref());
            }

            ui.add_space(18.0);
            ui.label(
                RichText::new(format!("Welcome back, {user}"))
                    .font(fonts::semibold(30.0))
                    .color(p.text_primary),
            );
            ui.add_space(6.0);
            ui.label(RichText::new(clock).size(13.0).color(p.text_muted));
            ui.add_space(26.0);

            // Centered Fogser Search bar above shortcut cards
            let search_w = (ui.available_width() - 48.0).clamp(260.0, 560.0);
            Frame::new()
                .fill(p.input)
                .stroke(Stroke::new(1.0, p.border_strong))
                .corner_radius(CornerRadius::same(12))
                .inner_margin(Margin::symmetric(14, 7))
                .show(ui, |ui| {
                    ui.set_width((search_w - 28.0).max(200.0));
                    ui.horizontal_centered(|ui| {
                        let (ic_r, _) =
                            ui.allocate_exact_size(Vec2::splat(16.0), Sense::hover());
                        draw_icon(ui.painter(), ic_r, Icon::Search, p.text_muted);
                        ui.add_space(4.0);

                        let clear_w = if app.home_search_draft.is_empty() {
                            0.0
                        } else {
                            24.0
                        };
                        let input_w = (ui.available_width() - 80.0 - clear_w).max(100.0);
                        let edit = ui.add_sized(
                            vec2(input_w, 30.0),
                            egui::TextEdit::singleline(&mut app.home_search_draft)
                                .frame(false)
                                .hint_text(
                                    RichText::new("Search with Fogser or enter URL...")
                                        .color(p.text_muted),
                                ),
                        );
                        let submit_enter =
                            edit.lost_focus() && ui.input(|i| i.key_pressed(egui::Key::Enter));

                        if !app.home_search_draft.is_empty()
                            && icon_button(
                                ui,
                                Icon::Close,
                                22.0,
                                12.0,
                                true,
                                false,
                                p,
                                "Clear",
                            )
                            .clicked()
                        {
                            app.home_search_draft.clear();
                        }

                        let submit_btn = ui
                            .add(
                                egui::Button::new(
                                    RichText::new("Search")
                                        .size(12.5)
                                        .strong()
                                        .color(p.btn_fg),
                                )
                                .fill(p.btn_bg)
                                .corner_radius(CornerRadius::same(7))
                                .min_size(vec2(70.0, 30.0)),
                            )
                            .on_hover_cursor(CursorIcon::PointingHand)
                            .clicked();

                        if (submit_enter || submit_btn)
                            && !app.home_search_draft.trim().is_empty()
                        {
                            let q = app.home_search_draft.clone();
                            app.navigate_input(&q, ctx);
                        }
                    });
                });

            ui.add_space(34.0);

            // Responsive shortcut card grid + "+ Add Shortcut"
            let shortcuts = app.state.shortcuts.clone();
            let mut open_req: Option<String> = None;
            let mut remove_req: Option<String> = None;

            let grid_max_w = (ui.available_width() - 48.0).clamp(260.0, 760.0);
            let card_w = 176.0;
            let card_h = 104.0;
            let cols = ((grid_max_w + 14.0) / (card_w + 14.0)).floor().max(1.0) as usize;

            let total_cards = shortcuts.len() + 1;
            let rows = (total_cards + cols - 1) / cols;

            for row in 0..rows {
                let start = row * cols;
                let end = (start + cols).min(total_cards);
                let row_count = end - start;
                let row_w = row_count as f32 * card_w + (row_count.saturating_sub(1)) as f32 * 14.0;

                ui.allocate_ui(vec2(row_w, card_h), |ui| {
                    ui.horizontal(|ui| {
                        ui.spacing_mut().item_spacing.x = 14.0;
                        for idx in start..end {
                            if idx < shortcuts.len() {
                                let sc = &shortcuts[idx];
                                let (rect, resp) = ui
                                    .allocate_exact_size(vec2(card_w, card_h), Sense::click());
                                let hovered = ui.rect_contains_pointer(rect);
                                if ui.is_rect_visible(rect) {
                                    let bg = if hovered { p.surface_hover } else { p.surface };
                                    let bc = if hovered { p.border_strong } else { p.border };
                                    ui.painter()
                                        .rect_filled(rect, CornerRadius::same(12), bg);
                                    ui.painter().rect_stroke(
                                        rect,
                                        CornerRadius::same(12),
                                        Stroke::new(1.0, bc),
                                        StrokeKind::Inside,
                                    );

                                    // Initial badge square
                                    let icon_box = Rect::from_center_size(
                                        pos2(rect.center().x, rect.top() + 34.0),
                                        Vec2::splat(34.0),
                                    );
                                    ui.painter().rect_filled(
                                        icon_box,
                                        CornerRadius::same(9),
                                        p.chip,
                                    );
                                    let initial = sc
                                        .name
                                        .chars()
                                        .next()
                                        .unwrap_or('S')
                                        .to_uppercase()
                                        .to_string();
                                    ui.painter().text(
                                        icon_box.center(),
                                        Align2::CENTER_CENTER,
                                        initial,
                                        FontId::proportional(14.0),
                                        p.text_primary,
                                    );

                                    // Title + muted domain
                                    ui.painter().text(
                                        pos2(rect.center().x, rect.top() + 67.0),
                                        Align2::CENTER_CENTER,
                                        &sc.name,
                                        fonts::semibold(13.0),
                                        p.text_primary,
                                    );
                                    ui.painter().text(
                                        pos2(rect.center().x, rect.top() + 85.0),
                                        Align2::CENTER_CENTER,
                                        domain_label(&sc.url),
                                        FontId::proportional(11.0),
                                        p.text_muted,
                                    );
                                }

                                let mut removed = false;
                                if hovered {
                                    let rm_rect = Rect::from_center_size(
                                        pos2(rect.right() - 14.0, rect.top() + 14.0),
                                        Vec2::splat(20.0),
                                    );
                                    let rm_resp = ui.interact(
                                        rm_rect,
                                        ui.id().with(("sc_rm", &sc.id)),
                                        Sense::click(),
                                    );
                                    if rm_resp.hovered() {
                                        ui.painter().rect_filled(
                                            rm_rect,
                                            CornerRadius::same(5),
                                            p.danger_bg,
                                        );
                                    }
                                    draw_icon(
                                        ui.painter(),
                                        rm_rect.shrink(4.5),
                                        Icon::Close,
                                        if rm_resp.hovered() {
                                            p.danger_fg
                                        } else {
                                            p.text_muted
                                        },
                                    );
                                    if rm_resp
                                        .on_hover_cursor(CursorIcon::PointingHand)
                                        .clicked()
                                    {
                                        remove_req = Some(sc.id.clone());
                                        removed = true;
                                    }
                                }
                                if !removed
                                    && resp.on_hover_cursor(CursorIcon::PointingHand).clicked()
                                {
                                    open_req = Some(sc.url.clone());
                                }
                            } else {
                                // "+ Add Shortcut" tile
                                let (rect, resp) = ui
                                    .allocate_exact_size(vec2(card_w, card_h), Sense::click());
                                let hovered = resp.hovered();
                                if ui.is_rect_visible(rect) {
                                    let bg = if hovered {
                                        p.surface_hover
                                    } else {
                                        Color32::TRANSPARENT
                                    };
                                    let bc = if hovered { p.border_strong } else { p.border };
                                    ui.painter()
                                        .rect_filled(rect, CornerRadius::same(12), bg);
                                    ui.painter().rect_stroke(
                                        rect,
                                        CornerRadius::same(12),
                                        Stroke::new(1.0, bc),
                                        StrokeKind::Inside,
                                    );

                                    let plus_box = Rect::from_center_size(
                                        pos2(rect.center().x, rect.top() + 38.0),
                                        Vec2::splat(32.0),
                                    );
                                    ui.painter().rect_filled(
                                        plus_box,
                                        CornerRadius::same(9),
                                        p.chip,
                                    );
                                    draw_icon(
                                        ui.painter(),
                                        plus_box.shrink(7.0),
                                        Icon::Plus,
                                        p.text_secondary,
                                    );
                                    ui.painter().text(
                                        pos2(rect.center().x, rect.top() + 74.0),
                                        Align2::CENTER_CENTER,
                                        "Add Shortcut",
                                        FontId::proportional(12.5),
                                        if hovered {
                                            p.text_primary
                                        } else {
                                            p.text_secondary
                                        },
                                    );
                                }
                                if resp.on_hover_cursor(CursorIcon::PointingHand).clicked() {
                                    app.add_shortcut_open = true;
                                    app.set_webview_visible(false);
                                }
                            }
                        }
                    });
                });
                ui.add_space(14.0);
            }

            ui.add_space(28.0);
            if let Some(u) = open_req {
                app.navigate_input(&u, ctx);
            }
            if let Some(id) = remove_req {
                app.state.shortcuts.retain(|s| s.id != id);
                app.persist();
            }
        });
    });
}
