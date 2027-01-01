use eframe::egui;

use crate::app::FogserApp;
use crate::models::{AuthUser, BookmarkItem, ExtensionItem, ShortcutItem};
use crate::utils::{is_external_url, is_internal_url, unique_id};

pub fn render(app: &mut FogserApp, ctx: &egui::Context) {
    if app.add_shortcut_open {
        egui::Window::new("Add Shortcut")
            .collapsible(false)
            .resizable(false)
            .show(ctx, |ui| {
                ui.label("Name");
                ui.text_edit_singleline(&mut app.shortcut_name_draft);
                ui.label("URL");
                ui.text_edit_singleline(&mut app.shortcut_url_draft);
                ui.horizontal(|ui| {
                    if ui.button("Save").clicked()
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
                        app.add_shortcut_open = false;
                        app.persist();
                    }
                    if ui.button("Cancel").clicked() {
                        app.add_shortcut_open = false;
                    }
                });
            });
    }

    if app.add_bookmark_open {
        egui::Window::new("Add Bookmark")
            .collapsible(false)
            .resizable(false)
            .show(ctx, |ui| {
                ui.label("Title");
                ui.text_edit_singleline(&mut app.bookmark_title_draft);
                ui.label("URL");
                ui.text_edit_singleline(&mut app.bookmark_url_draft);
                ui.label("Folder");
                ui.text_edit_singleline(&mut app.bookmark_folder_draft);
                ui.horizontal(|ui| {
                    if ui.button("Save").clicked()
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
                        app.add_bookmark_open = false;
                        app.persist();
                    }
                    if ui.button("Cancel").clicked() {
                        app.add_bookmark_open = false;
                    }
                });
            });
    }

    if app.add_extension_open {
        egui::Window::new("Load unpacked extension")
            .collapsible(false)
            .resizable(false)
            .show(ctx, |ui| {
                ui.label("Name");
                ui.text_edit_singleline(&mut app.ext_name_draft);
                ui.label("Version");
                ui.text_edit_singleline(&mut app.ext_version_draft);
                ui.label("Description");
                ui.text_edit_singleline(&mut app.ext_desc_draft);
                ui.horizontal(|ui| {
                    if ui.button("Add").clicked() && !app.ext_name_draft.trim().is_empty() {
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
                        app.add_extension_open = false;
                        app.persist();
                    }
                    if ui.button("Cancel").clicked() {
                        app.add_extension_open = false;
                    }
                });
            });
    }

    if app.auth_modal_open {
        egui::Window::new("Sign in to Fogser")
            .collapsible(false)
            .resizable(false)
            .show(ctx, |ui| {
                ui.horizontal(|ui| {
                    for prov in ["google", "github", "email"] {
                        if ui
                            .selectable_label(app.auth_provider == prov, prov.to_uppercase())
                            .clicked()
                        {
                            app.auth_provider = prov.into();
                        }
                    }
                });
                ui.label("Name");
                ui.text_edit_singleline(&mut app.auth_name_draft);
                ui.label("Email");
                ui.text_edit_singleline(&mut app.auth_email_draft);
                if app.auth_provider == "email" {
                    ui.label("Password");
                    ui.add(egui::TextEdit::singleline(&mut app.auth_password_draft).password(true));
                }
                ui.horizontal(|ui| {
                    if ui.button("Sign in").clicked() && !app.auth_email_draft.trim().is_empty() {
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
                        app.auth_modal_open = false;
                        app.persist();
                        app.notify("Berhasil masuk");
                    }
                    if ui.button("Cancel").clicked() {
                        app.auth_modal_open = false;
                    }
                });
            });
    }
}
