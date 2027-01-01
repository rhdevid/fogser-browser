use eframe::egui::{
    self, vec2, Align, Align2, CornerRadius, CursorIcon, Frame, Layout, Margin, Order,
    RichText, Sense, Stroke,
};

use crate::app::FogserApp;
use crate::models::{AuthUser, BookmarkItem, ExtensionItem, ShortcutItem};
use crate::theme::Palette;
use crate::ui::icons::{icon_button, primary_button, secondary_button, Icon};
use crate::utils::{is_external_url, is_internal_url, unique_id};

pub fn render(app: &mut FogserApp, ctx: &egui::Context, p: &Palette) {
    let any_open = app.add_shortcut_open
        || app.add_bookmark_open
        || app.add_extension_open
        || app.auth_modal_open;
    if !any_open {
        return;
    }

    // Dimmed full-window backdrop layer behind modal card
    let screen = ctx.screen_rect();
    egui::Area::new(egui::Id::new("fogser_modal_backdrop"))
        .order(Order::Foreground)
        .fixed_pos(screen.min)
        .show(ctx, |ui| {
            let (rect, resp) = ui.allocate_exact_size(screen.size(), Sense::click());
            ui.painter().rect_filled(rect, CornerRadius::same(0), p.backdrop);
            if resp.clicked() {
                app.add_shortcut_open = false;
                app.add_bookmark_open = false;
                app.add_extension_open = false;
                app.auth_modal_open = false;
            }
        });

    if app.add_shortcut_open {
        modal_shell(ctx, "add_shortcut_modal", "Add Shortcut", p, |ui, close| {
            field_label(ui, "Name", p);
            styled_input(ui, &mut app.shortcut_name_draft, "e.g. GitHub", false, p);
            ui.add_space(12.0);
            field_label(ui, "URL", p);
            styled_input(
                ui,
                &mut app.shortcut_url_draft,
                "https://github.com",
                false,
                p,
            );
            ui.add_space(20.0);
            ui.with_layout(Layout::right_to_left(Align::Center), |ui| {
                ui.spacing_mut().item_spacing.x = 8.0;
                if primary_button(ui, "Save", p).clicked()
                    && !app.shortcut_name_draft.trim().is_empty()
                    && !app.shortcut_url_draft.trim().is_empty()
                {
                    let raw = app.shortcut_url_draft.trim();
                    let url = if is_external_url(raw) || is_internal_url(raw) {
                        raw.to_string()
                    } else {
                        format!("https://{raw}")
                    };
                    app.state.shortcuts.push(ShortcutItem {
                        id: unique_id("sc"),
                        name: app.shortcut_name_draft.trim().to_string(),
                        url,
                    });
                    app.shortcut_name_draft.clear();
                    app.shortcut_url_draft.clear();
                    *close = true;
                    app.persist();
                    app.notify("Shortcut added");
                }
                if secondary_button(ui, "Cancel", p).clicked() {
                    *close = true;
                }
            });
        })
        .then(|| app.add_shortcut_open = false);
    }

    if app.add_bookmark_open {
        modal_shell(ctx, "add_bookmark_modal", "Add Bookmark", p, |ui, close| {
            field_label(ui, "Title", p);
            styled_input(ui, &mut app.bookmark_title_draft, "Page title", false, p);
            ui.add_space(12.0);
            field_label(ui, "URL", p);
            styled_input(
                ui,
                &mut app.bookmark_url_draft,
                "https://example.com",
                false,
                p,
            );
            ui.add_space(12.0);
            field_label(ui, "Folder", p);
            ui.horizontal_wrapped(|ui| {
                ui.spacing_mut().item_spacing = vec2(6.0, 6.0);
                for folder in [
                    "Bookmarks Bar",
                    "Development",
                    "Design Inspiration",
                    "Other Bookmarks",
                ] {
                    let active = app.bookmark_folder_draft == folder;
                    if ui
                        .add(
                            egui::Button::new(RichText::new(folder).size(11.5).color(
                                if active { p.btn_fg } else { p.text_secondary },
                            ))
                            .fill(if active { p.btn_bg } else { p.chip })
                            .corner_radius(CornerRadius::same(6)),
                        )
                        .on_hover_cursor(CursorIcon::PointingHand)
                        .clicked()
                    {
                        app.bookmark_folder_draft = folder.into();
                    }
                }
            });
            ui.add_space(20.0);
            ui.with_layout(Layout::right_to_left(Align::Center), |ui| {
                ui.spacing_mut().item_spacing.x = 8.0;
                if primary_button(ui, "Save", p).clicked()
                    && !app.bookmark_title_draft.trim().is_empty()
                    && !app.bookmark_url_draft.trim().is_empty()
                {
                    let raw = app.bookmark_url_draft.trim();
                    let url = if is_external_url(raw) || is_internal_url(raw) {
                        raw.to_string()
                    } else {
                        format!("https://{raw}")
                    };
                    app.state.bookmarks.insert(
                        0,
                        BookmarkItem {
                            id: unique_id("bm"),
                            title: app.bookmark_title_draft.trim().to_string(),
                            url,
                            folder: app.bookmark_folder_draft.trim().to_string(),
                        },
                    );
                    app.bookmark_title_draft.clear();
                    app.bookmark_url_draft.clear();
                    *close = true;
                    app.persist();
                    app.notify("Bookmark saved");
                }
                if secondary_button(ui, "Cancel", p).clicked() {
                    *close = true;
                }
            });
        })
        .then(|| app.add_bookmark_open = false);
    }

    if app.add_extension_open {
        modal_shell(
            ctx,
            "add_extension_modal",
            "Load unpacked extension",
            p,
            |ui, close| {
                field_label(ui, "Extension name", p);
                styled_input(ui, &mut app.ext_name_draft, "My Extension", false, p);
                ui.add_space(12.0);
                field_label(ui, "Version", p);
                styled_input(ui, &mut app.ext_version_draft, "1.0.0", false, p);
                ui.add_space(12.0);
                field_label(ui, "Description", p);
                styled_input(
                    ui,
                    &mut app.ext_desc_draft,
                    "Short description of what this extension does",
                    false,
                    p,
                );
                ui.add_space(20.0);
                ui.with_layout(Layout::right_to_left(Align::Center), |ui| {
                    ui.spacing_mut().item_spacing.x = 8.0;
                    if primary_button(ui, "Add extension", p).clicked()
                        && !app.ext_name_draft.trim().is_empty()
                    {
                        app.state.extensions.insert(
                            0,
                            ExtensionItem {
                                id: unique_id("ext"),
                                name: app.ext_name_draft.trim().to_string(),
                                version: app.ext_version_draft.trim().to_string(),
                                description: app.ext_desc_draft.trim().to_string(),
                                enabled: true,
                            },
                        );
                        app.ext_name_draft.clear();
                        app.ext_desc_draft.clear();
                        *close = true;
                        app.persist();
                        app.notify("Extension added");
                    }
                    if secondary_button(ui, "Cancel", p).clicked() {
                        *close = true;
                    }
                });
            },
        )
        .then(|| app.add_extension_open = false);
    }

    if app.auth_modal_open {
        modal_shell(ctx, "auth_modal", "Sign in to Fogser", p, |ui, close| {
            ui.horizontal(|ui| {
                ui.spacing_mut().item_spacing.x = 6.0;
                for (prov, label) in [
                    ("google", "Google"),
                    ("github", "GitHub"),
                    ("email", "Email"),
                ] {
                    let active = app.auth_provider == prov;
                    if ui
                        .add(
                            egui::Button::new(RichText::new(label).size(12.0).color(
                                if active { p.btn_fg } else { p.text_secondary },
                            ))
                            .fill(if active { p.btn_bg } else { p.input })
                            .stroke(Stroke::new(
                                1.0,
                                if active { p.btn_bg } else { p.border },
                            ))
                            .corner_radius(CornerRadius::same(7))
                            .min_size(vec2(96.0, 32.0)),
                        )
                        .on_hover_cursor(CursorIcon::PointingHand)
                        .clicked()
                    {
                        app.auth_provider = prov.into();
                    }
                }
            });
            ui.add_space(16.0);
            field_label(ui, "Name", p);
            styled_input(ui, &mut app.auth_name_draft, "Your name", false, p);
            ui.add_space(12.0);
            field_label(ui, "Email", p);
            styled_input(ui, &mut app.auth_email_draft, "you@example.com", false, p);
            if app.auth_provider == "email" {
                ui.add_space(12.0);
                field_label(ui, "Password", p);
                styled_input(ui, &mut app.auth_password_draft, "••••••••", true, p);
            }
            ui.add_space(20.0);
            ui.with_layout(Layout::right_to_left(Align::Center), |ui| {
                ui.spacing_mut().item_spacing.x = 8.0;
                if primary_button(ui, "Sign in", p).clicked()
                    && !app.auth_email_draft.trim().is_empty()
                {
                    let name = if app.auth_name_draft.trim().is_empty() {
                        app.auth_email_draft
                            .split('@')
                            .next()
                            .unwrap_or("User")
                            .to_string()
                    } else {
                        app.auth_name_draft.trim().to_string()
                    };
                    app.state.auth_user = Some(AuthUser {
                        name: name.clone(),
                        email: app.auth_email_draft.trim().to_string(),
                        provider: app.auth_provider.clone(),
                    });
                    app.state.settings.user_name = name;
                    app.state.settings.user_email = app.auth_email_draft.trim().to_string();
                    app.auth_password_draft.clear();
                    *close = true;
                    app.persist();
                    app.notify("Signed in");
                }
                if secondary_button(ui, "Cancel", p).clicked() {
                    *close = true;
                }
            });
        })
        .then(|| app.auth_modal_open = false);
    }
}

fn modal_shell(
    ctx: &egui::Context,
    id: &str,
    title: &str,
    p: &Palette,
    body: impl FnOnce(&mut egui::Ui, &mut bool),
) -> bool {
    let mut should_close = false;
    egui::Area::new(egui::Id::new(id))
        .order(Order::Tooltip)
        .anchor(Align2::CENTER_CENTER, vec2(0.0, 0.0))
        .show(ctx, |ui| {
            Frame::new()
                .fill(p.surface)
                .stroke(Stroke::new(1.0, p.border_strong))
                .corner_radius(CornerRadius::same(14))
                .inner_margin(Margin::same(22))
                .show(ui, |ui| {
                    ui.set_width(360.0);
                    ui.horizontal_centered(|ui| {
                        ui.label(
                            RichText::new(title)
                                .size(17.0)
                                .strong()
                                .color(p.text_primary),
                        );
                        ui.with_layout(Layout::right_to_left(Align::Center), |ui| {
                            if icon_button(ui, Icon::Close, 26.0, 13.0, true, false, p, "Close")
                                .clicked()
                            {
                                should_close = true;
                            }
                        });
                    });
                    ui.add_space(16.0);
                    body(ui, &mut should_close);
                });
        });

    if ctx.input(|i| i.key_pressed(egui::Key::Escape)) {
        should_close = true;
    }
    should_close
}

fn field_label(ui: &mut egui::Ui, label: &str, p: &Palette) {
    ui.label(RichText::new(label).size(12.0).color(p.text_secondary));
    ui.add_space(4.0);
}

fn styled_input(
    ui: &mut egui::Ui,
    text: &mut String,
    hint: &str,
    password: bool,
    p: &Palette,
) {
    Frame::new()
        .fill(p.input)
        .stroke(Stroke::new(1.0, p.border))
        .corner_radius(CornerRadius::same(8))
        .inner_margin(Margin::symmetric(10, 6))
        .show(ui, |ui| {
            ui.set_width(ui.available_width());
            ui.add_sized(
                vec2(ui.available_width(), 22.0),
                egui::TextEdit::singleline(text)
                    .frame(false)
                    .password(password)
                    .hint_text(RichText::new(hint).color(p.text_muted)),
            );
        });
}
