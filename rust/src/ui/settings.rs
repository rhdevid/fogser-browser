use eframe::egui::{self, Align, CornerRadius, Frame, Layout, Margin, RichText, ScrollArea, Stroke};

use crate::app::FogserApp;
use crate::models::{
    AccentColor, BrowserSettings, SettingsTab, SidebarPosition, TabCloseBehavior, ThemeMode,
    ThemeTone,
};
use crate::theme::Palette;

pub fn render(app: &mut FogserApp, ui: &mut egui::Ui, p: &Palette) {
    let mut dirty = false;
    ScrollArea::vertical().show(ui, |ui| {
        ui.add_space(20.0);
        ui.horizontal(|ui| {
            ui.heading(RichText::new("Settings").color(p.text_primary));
            ui.with_layout(Layout::right_to_left(Align::Center), |ui| {
                ui.add(
                    egui::TextEdit::singleline(&mut app.settings_search)
                        .hint_text("Search settings..."),
                );
            });
        });
        ui.add_space(12.0);
        ui.horizontal_wrapped(|ui| {
            for (tab, label) in [
                (SettingsTab::Profile, "Profile"),
                (SettingsTab::General, "General"),
                (SettingsTab::Appearance, "Appearance"),
                (SettingsTab::SearchEngine, "Search Engine"),
                (SettingsTab::Privacy, "Privacy & Security"),
                (SettingsTab::Downloads, "Downloads"),
                (SettingsTab::System, "System"),
                (SettingsTab::About, "About"),
            ] {
                if ui.selectable_label(app.settings_tab == tab, label).clicked() {
                    app.settings_tab = tab;
                }
            }
        });
        ui.separator();
        ui.add_space(12.0);

        match app.settings_tab {
            SettingsTab::Profile => {
                Frame::new()
                    .fill(p.surface)
                    .stroke(Stroke::new(1.0, p.border))
                    .corner_radius(CornerRadius::same(10))
                    .inner_margin(Margin::same(16))
                    .show(ui, |ui| {
                        let (name, email, status) = match &app.state.auth_user {
                            Some(u) => (
                                u.name.clone(),
                                u.email.clone(),
                                format!("Signed in ({})", u.provider),
                            ),
                            None => (
                                app.state.settings.user_name.clone(),
                                app.state.settings.user_email.clone(),
                                "Local profile".into(),
                            ),
                        };
                        ui.label(RichText::new(name).size(16.0).strong().color(p.text_primary));
                        ui.label(
                            RichText::new(format!("{status} · {email}"))
                                .size(12.5)
                                .color(p.text_muted),
                        );
                        ui.add_space(8.0);
                        if ui.button("Sign in (Google / GitHub / Email)").clicked() {
                            app.auth_modal_open = true;
                        }
                        if app.state.auth_user.is_some() && ui.button("Sign out").clicked() {
                            app.state.auth_user = None;
                            dirty = true;
                        }
                    });
                ui.add_space(10.0);
                dirty |= ui
                    .checkbox(
                        &mut app.state.settings.offer_save_passwords,
                        "Passwords & Autofill — Offer to save passwords",
                    )
                    .changed();
            }
            SettingsTab::General => {
                ui.label(format!("Startup mode: {}", app.state.settings.startup_mode));
                ui.label(format!("Language: {}", app.state.settings.language));
                dirty |= ui
                    .checkbox(
                        &mut app.state.settings.check_spelling,
                        "Check spelling while typing",
                    )
                    .changed();
            }
            SettingsTab::Appearance => {
                ui.label(RichText::new("Theme mode").strong().color(p.text_primary));
                ui.horizontal(|ui| {
                    for (mode, label) in [
                        (ThemeMode::Dark, "Dark"),
                        (ThemeMode::Light, "Light"),
                        (ThemeMode::System, "System"),
                    ] {
                        if ui
                            .selectable_label(app.state.settings.theme_mode == mode, label)
                            .clicked()
                        {
                            app.state.settings.theme_mode = mode;
                            app.state.settings.theme_tone = match mode {
                                ThemeMode::Light => ThemeTone::Paper,
                                _ => ThemeTone::Carbon,
                            };
                            dirty = true;
                        }
                    }
                });
                ui.add_space(8.0);
                ui.label(RichText::new("Surface theme").strong().color(p.text_primary));
                ui.horizontal_wrapped(|ui| {
                    for (tone, label) in [
                        (ThemeTone::Carbon, "Dark Carbon"),
                        (ThemeTone::Obsidian, "Obsidian"),
                        (ThemeTone::Slate, "Matte Slate"),
                        (ThemeTone::Midnight, "Midnight Blue"),
                        (ThemeTone::Paper, "Pure Light"),
                        (ThemeTone::Alabaster, "Alabaster"),
                        (ThemeTone::Stone, "Warm Stone"),
                    ] {
                        if ui
                            .selectable_label(app.state.settings.theme_tone == tone, label)
                            .clicked()
                        {
                            app.state.settings.theme_tone = tone;
                            dirty = true;
                        }
                    }
                });
                ui.add_space(8.0);
                ui.label(RichText::new("Accent color").strong().color(p.text_primary));
                ui.horizontal_wrapped(|ui| {
                    for (acc, label) in [
                        (AccentColor::Default, "Neutral"),
                        (AccentColor::Blue, "Blue"),
                        (AccentColor::Emerald, "Emerald"),
                        (AccentColor::Indigo, "Indigo"),
                        (AccentColor::Amber, "Amber"),
                        (AccentColor::Rose, "Rose"),
                    ] {
                        if ui
                            .selectable_label(app.state.settings.accent_color == acc, label)
                            .clicked()
                        {
                            app.state.settings.accent_color = acc;
                            dirty = true;
                        }
                    }
                });
                ui.add_space(8.0);
                dirty |= ui
                    .add(
                        egui::Slider::new(&mut app.state.settings.font_size_px, 12.0..=18.0)
                            .text("Font size (px)"),
                    )
                    .changed();
                dirty |= ui
                    .checkbox(&mut app.state.settings.show_home_button, "Show Home button")
                    .changed();
                dirty |= ui
                    .checkbox(
                        &mut app.state.settings.show_bookmarks_bar,
                        "Show Bookmarks bar",
                    )
                    .changed();
                dirty |= ui
                    .checkbox(
                        &mut app.state.settings.show_toolbar_extensions,
                        "Show Extensions shortcut in toolbar",
                    )
                    .changed();
                dirty |= ui
                    .checkbox(
                        &mut app.state.settings.show_toolbar_downloads,
                        "Show Downloads shortcut in toolbar",
                    )
                    .changed();
                dirty |= ui
                    .checkbox(
                        &mut app.state.settings.show_full_url,
                        "Always show full URLs in address bar",
                    )
                    .changed();
                dirty |= ui
                    .checkbox(&mut app.state.settings.compact_mode, "Compact mode")
                    .changed();
                ui.horizontal(|ui| {
                    ui.label("Sidebar position:");
                    if ui
                        .selectable_label(
                            app.state.settings.sidebar_position == SidebarPosition::Left,
                            "Left",
                        )
                        .clicked()
                    {
                        app.state.settings.sidebar_position = SidebarPosition::Left;
                        dirty = true;
                    }
                    if ui
                        .selectable_label(
                            app.state.settings.sidebar_position == SidebarPosition::Right,
                            "Right",
                        )
                        .clicked()
                    {
                        app.state.settings.sidebar_position = SidebarPosition::Right;
                        dirty = true;
                    }
                });
                ui.horizontal(|ui| {
                    ui.label("Tab close buttons:");
                    for (b, label) in [
                        (TabCloseBehavior::Active, "Active only"),
                        (TabCloseBehavior::Hover, "On hover"),
                        (TabCloseBehavior::Always, "Always"),
                    ] {
                        if ui
                            .selectable_label(app.state.settings.tab_close_behavior == b, label)
                            .clicked()
                        {
                            app.state.settings.tab_close_behavior = b;
                            dirty = true;
                        }
                    }
                });
                ui.add_space(6.0);
                if ui.button("Reset theme to default").clicked() {
                    let d = BrowserSettings::default();
                    app.state.settings.theme_mode = d.theme_mode;
                    app.state.settings.theme_tone = d.theme_tone;
                    app.state.settings.accent_color = d.accent_color;
                    app.state.settings.font_size_px = d.font_size_px;
                    app.state.settings.compact_mode = d.compact_mode;
                    dirty = true;
                }
            }
            SettingsTab::SearchEngine => {
                ui.label(
                    RichText::new(format!(
                        "Default search engine: {}",
                        app.state.settings.search_engine
                    ))
                    .strong()
                    .color(p.text_primary),
                );
                ui.label(
                    RichText::new(format!("API endpoint: {}", crate::FOGSER_SEARCH_API_URL))
                        .size(12.0)
                        .color(p.text_muted),
                );
                dirty |= ui
                    .checkbox(
                        &mut app.state.settings.show_search_suggestions,
                        "Show search suggestions",
                    )
                    .changed();
                dirty |= ui
                    .checkbox(
                        &mut app.state.settings.address_bar_shortcuts,
                        "Address bar search shortcuts",
                    )
                    .changed();
            }
            SettingsTab::Privacy => {
                dirty |= ui
                    .checkbox(
                        &mut app.state.settings.block_third_party_cookies,
                        "Block third-party cookies",
                    )
                    .changed();
                dirty |= ui
                    .checkbox(&mut app.state.settings.https_only_mode, "HTTPS-Only Mode")
                    .changed();
                dirty |= ui
                    .checkbox(
                        &mut app.state.settings.send_do_not_track,
                        "Send \"Do Not Track\"",
                    )
                    .changed();
                dirty |= ui
                    .checkbox(
                        &mut app.state.settings.clear_data_on_exit,
                        "Clear browsing data on exit",
                    )
                    .changed();
                if ui.button("Clear browsing data").clicked() {
                    app.state.history.clear();
                    app.state.downloads.clear();
                    dirty = true;
                    app.notify("Data penjelajahan dibersihkan");
                }
            }
            SettingsTab::Downloads => {
                ui.label(format!("Location: {}", app.state.settings.download_location));
                dirty |= ui
                    .checkbox(
                        &mut app.state.settings.ask_where_to_save,
                        "Ask where to save each file",
                    )
                    .changed();
                dirty |= ui
                    .checkbox(
                        &mut app.state.settings.notify_downloads,
                        "Show downloads notice when finished",
                    )
                    .changed();
            }
            SettingsTab::System => {
                dirty |= ui
                    .checkbox(&mut app.state.settings.memory_saver, "Memory Saver")
                    .changed();
                dirty |= ui
                    .checkbox(&mut app.state.settings.energy_saver, "Energy Saver")
                    .changed();
                dirty |= ui
                    .checkbox(
                        &mut app.state.settings.hardware_acceleration,
                        "Hardware acceleration",
                    )
                    .changed();
                dirty |= ui
                    .checkbox(
                        &mut app.state.settings.background_apps,
                        "Continue running background apps when closed",
                    )
                    .changed();
            }
            SettingsTab::About => {
                ui.label(
                    RichText::new("Fogser Browser")
                        .size(22.0)
                        .strong()
                        .color(p.text_primary),
                );
                ui.add_space(4.0);
                ui.label(
                    RichText::new("Version 1.4.2 (Official Build) 64-bit")
                        .size(13.0)
                        .color(p.text_secondary),
                );
                ui.label(
                    RichText::new("Fogser is up to date · Default search engine: Fogser Search")
                        .size(12.5)
                        .color(p.text_muted),
                );
                ui.add_space(12.0);
                ui.horizontal(|ui| {
                    if ui.button("Check for updates").clicked() {
                        app.notify("Fogser is up to date (v1.4.2)");
                    }
                    if ui.button("Reset settings to default").clicked() {
                        app.state.settings = BrowserSettings::default();
                        dirty = true;
                        app.notify("Pengaturan dikembalikan ke default");
                    }
                });
            }
        }
    });
    if dirty {
        app.persist();
    }
}
