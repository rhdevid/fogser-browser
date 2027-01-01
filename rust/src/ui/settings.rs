use eframe::egui::{
    self, pos2, vec2, Align, Align2, Color32, CornerRadius, CursorIcon, FontId, Frame, Layout,
    Margin, RichText, ScrollArea, Sense, Stroke, StrokeKind, Vec2,
};

use crate::app::FogserApp;
use crate::models::{
    AccentColor, BrowserSettings, SettingsTab, SidebarPosition, TabCloseBehavior, ThemeMode,
    ThemeTone,
};
use crate::theme::Palette;
use crate::ui::icons::{
    card_frame, danger_button, draw_fogser_logo, draw_icon, hairline_divider, nav_row,
    primary_button, search_box, secondary_button, setting_toggle_row, Icon,
};

const CATEGORIES: [(SettingsTab, Icon, &str); 8] = [
    (SettingsTab::Profile, Icon::User, "Profile"),
    (SettingsTab::General, Icon::Sliders, "General"),
    (SettingsTab::Appearance, Icon::Sparkles, "Appearance"),
    (SettingsTab::SearchEngine, Icon::Search, "Search Engine"),
    (SettingsTab::Privacy, Icon::ShieldCheck, "Privacy & Security"),
    (SettingsTab::Downloads, Icon::Download, "Downloads"),
    (SettingsTab::System, Icon::Cpu, "System"),
    (SettingsTab::About, Icon::Info, "About"),
];

pub fn render(app: &mut FogserApp, ui: &mut egui::Ui, p: &Palette) {
    let mut dirty = false;

    ScrollArea::vertical().show(ui, |ui| {
        let max_w = (ui.available_width() - 48.0).clamp(360.0, 980.0);
        ui.vertical_centered(|ui| {
            ui.set_max_width(max_w);
            ui.with_layout(Layout::top_down(Align::LEFT), |ui| {
                ui.add_space(26.0);
                ui.horizontal_centered(|ui| {
                    ui.label(
                        RichText::new("Settings")
                            .size(24.0)
                            .strong()
                            .color(p.text_primary),
                    );
                    ui.with_layout(Layout::right_to_left(Align::Center), |ui| {
                        search_box(
                            ui,
                            &mut app.settings_search,
                            "Search settings...",
                            240.0,
                            30.0,
                            p,
                        );
                    });
                });

                ui.add_space(20.0);

                let q = app.settings_search.trim().to_ascii_lowercase();
                let is_wide = ui.available_width() >= 700.0;

                if is_wide {
                    let rail_w = 204.0;
                    let gap = 28.0;
                    let content_w = (ui.available_width() - rail_w - gap).max(320.0);
                    ui.horizontal_top(|ui| {
                        ui.allocate_ui_with_layout(
                            vec2(rail_w, 0.0),
                            Layout::top_down(Align::LEFT),
                            |ui| {
                                for (tab, icon, label) in CATEGORIES {
                                    if !q.is_empty() && !label.to_ascii_lowercase().contains(&q) {
                                        continue;
                                    }
                                    if nav_row(ui, icon, label, app.settings_tab == tab, 36.0, p)
                                        .clicked()
                                    {
                                        app.settings_tab = tab;
                                    }
                                    ui.add_space(3.0);
                                }
                            },
                        );

                        ui.add_space(gap);

                        ui.allocate_ui_with_layout(
                            vec2(content_w, 0.0),
                            Layout::top_down(Align::LEFT),
                            |ui| {
                                dirty |= render_active_section(app, ui, p);
                            },
                        );
                    });
                } else {
                    ui.horizontal_wrapped(|ui| {
                        ui.spacing_mut().item_spacing = vec2(6.0, 6.0);
                        for (tab, _icon, label) in CATEGORIES {
                            let active = app.settings_tab == tab;
                            if ui
                                .add(
                                    egui::Button::new(RichText::new(label).size(12.0).color(
                                        if active { p.btn_fg } else { p.text_secondary },
                                    ))
                                    .fill(if active { p.btn_bg } else { p.chip })
                                    .corner_radius(CornerRadius::same(6)),
                                )
                                .on_hover_cursor(CursorIcon::PointingHand)
                                .clicked()
                            {
                                app.settings_tab = tab;
                            }
                        }
                    });
                    ui.add_space(16.0);
                    dirty |= render_active_section(app, ui, p);
                }

                ui.add_space(36.0);
            });
        });
    });

    if dirty {
        app.persist();
    }
}

fn section_title(ui: &mut egui::Ui, title: &str, subtitle: &str, p: &Palette) {
    ui.label(
        RichText::new(title)
            .size(17.0)
            .strong()
            .color(p.text_primary),
    );
    if !subtitle.is_empty() {
        ui.add_space(2.0);
        ui.label(RichText::new(subtitle).size(12.5).color(p.text_muted));
    }
    ui.add_space(14.0);
}

fn render_active_section(app: &mut FogserApp, ui: &mut egui::Ui, p: &Palette) -> bool {
    let mut dirty = false;

    match app.settings_tab {
        SettingsTab::Profile => {
            section_title(
                ui,
                "Profile & Account",
                "Manage your local browser profile and autofill preferences.",
                p,
            );
            card_frame(p, 20, 12).show(ui, |ui| {
                ui.set_width(ui.available_width());
                let (name, email, status) = match &app.state.auth_user {
                    Some(u) => (
                        u.name.clone(),
                        u.email.clone(),
                        format!("Signed in with {}", u.provider),
                    ),
                    None => (
                        app.state.settings.user_name.clone(),
                        app.state.settings.user_email.clone(),
                        "Local profile".into(),
                    ),
                };
                ui.horizontal_centered(|ui| {
                    let (av_r, _) = ui.allocate_exact_size(Vec2::splat(48.0), Sense::hover());
                    ui.painter()
                        .circle_filled(av_r.center(), 24.0, p.active_tab);
                    ui.painter().circle_stroke(
                        av_r.center(),
                        24.0,
                        Stroke::new(1.0, p.border_strong),
                    );
                    let initial = name
                        .chars()
                        .next()
                        .unwrap_or('A')
                        .to_uppercase()
                        .to_string();
                    ui.painter().text(
                        av_r.center(),
                        Align2::CENTER_CENTER,
                        initial,
                        FontId::proportional(19.0),
                        p.text_primary,
                    );
                    ui.add_space(10.0);
                    ui.vertical(|ui| {
                        ui.label(
                            RichText::new(name)
                                .size(16.0)
                                .strong()
                                .color(p.text_primary),
                        );
                        ui.label(
                            RichText::new(format!("{status} · {email}"))
                                .size(12.2)
                                .color(p.text_muted),
                        );
                    });
                    ui.with_layout(Layout::right_to_left(Align::Center), |ui| {
                        if app.state.auth_user.is_some()
                            && secondary_button(ui, "Sign out", p).clicked()
                        {
                            app.state.auth_user = None;
                            dirty = true;
                            app.notify("Signed out");
                        }
                        if primary_button(ui, "Sign in", p).clicked() {
                            app.auth_modal_open = true;
                            app.set_webview_visible(false);
                        }
                    });
                });
            });

            ui.add_space(14.0);
            card_frame(p, 18, 12).show(ui, |ui| {
                ui.set_width(ui.available_width());
                ui.horizontal_centered(|ui| {
                    let (ic_r, _) = ui.allocate_exact_size(Vec2::splat(20.0), Sense::hover());
                    draw_icon(ui.painter(), ic_r, Icon::Key, p.text_secondary);
                    ui.label(
                        RichText::new("Passwords & Autofill")
                            .size(13.5)
                            .strong()
                            .color(p.text_primary),
                    );
                });
                ui.add_space(10.0);
                hairline_divider(ui, p.border);
                ui.add_space(10.0);
                dirty |= setting_toggle_row(
                    ui,
                    "Offer to save passwords",
                    "Prompt before storing login credentials locally.",
                    &mut app.state.settings.offer_save_passwords,
                    p,
                );
            });
        }

        SettingsTab::General => {
            section_title(
                ui,
                "General",
                "Startup behavior, language preferences, and typing assistance.",
                p,
            );
            card_frame(p, 18, 12).show(ui, |ui| {
                ui.set_width(ui.available_width());
                key_value_row(ui, "On startup", &app.state.settings.startup_mode, p);
                ui.add_space(10.0);
                hairline_divider(ui, p.border);
                ui.add_space(10.0);
                key_value_row(ui, "Preferred language", &app.state.settings.language, p);
                ui.add_space(10.0);
                hairline_divider(ui, p.border);
                ui.add_space(10.0);
                dirty |= setting_toggle_row(
                    ui,
                    "Check spelling while typing",
                    "Underline misspelled words in editable text fields.",
                    &mut app.state.settings.check_spelling,
                    p,
                );
            });
        }

        SettingsTab::Appearance => {
            section_title(
                ui,
                "Appearance",
                "Customize theme mode, surface palette, accent color, and toolbar layout.",
                p,
            );

            // Theme mode + Surface swatches card
            card_frame(p, 18, 12).show(ui, |ui| {
                ui.set_width(ui.available_width());
                ui.label(
                    RichText::new("Theme mode")
                        .size(13.5)
                        .strong()
                        .color(p.text_primary),
                );
                ui.add_space(10.0);
                ui.horizontal(|ui| {
                    ui.spacing_mut().item_spacing.x = 8.0;
                    for (mode, label) in [
                        (ThemeMode::Dark, "Dark"),
                        (ThemeMode::Light, "Light"),
                        (ThemeMode::System, "System"),
                    ] {
                        let active = app.state.settings.theme_mode == mode;
                        let (r, resp) = ui.allocate_exact_size(vec2(104.0, 34.0), Sense::click());
                        ui.painter().rect_filled(
                            r,
                            CornerRadius::same(8),
                            if active { p.btn_bg } else { p.input },
                        );
                        ui.painter().rect_stroke(
                            r,
                            CornerRadius::same(8),
                            Stroke::new(
                                1.0,
                                if active { p.btn_bg } else { p.border_strong },
                            ),
                            StrokeKind::Inside,
                        );
                        ui.painter().text(
                            r.center(),
                            Align2::CENTER_CENTER,
                            label,
                            FontId::proportional(12.5),
                            if active { p.btn_fg } else { p.text_primary },
                        );
                        if resp.on_hover_cursor(CursorIcon::PointingHand).clicked() {
                            app.state.settings.theme_mode = mode;
                            app.state.settings.theme_tone = match mode {
                                ThemeMode::Light => ThemeTone::Paper,
                                _ => ThemeTone::Carbon,
                            };
                            dirty = true;
                        }
                    }
                });

                ui.add_space(16.0);
                hairline_divider(ui, p.border);
                ui.add_space(14.0);

                ui.label(
                    RichText::new("Surface theme")
                        .size(13.5)
                        .strong()
                        .color(p.text_primary),
                );
                ui.add_space(10.0);
                ui.horizontal_wrapped(|ui| {
                    ui.spacing_mut().item_spacing = vec2(8.0, 8.0);
                    let tones = [
                        (ThemeTone::Carbon, "Carbon", Color32::from_rgb(19, 20, 22)),
                        (ThemeTone::Obsidian, "Obsidian", Color32::from_rgb(10, 11, 13)),
                        (ThemeTone::Slate, "Matte Slate", Color32::from_rgb(33, 36, 42)),
                        (ThemeTone::Midnight, "Midnight", Color32::from_rgb(17, 24, 39)),
                        (ThemeTone::Paper, "Pure Light", Color32::from_rgb(248, 249, 251)),
                        (ThemeTone::Alabaster, "Alabaster", Color32::from_rgb(255, 255, 255)),
                        (ThemeTone::Stone, "Warm Stone", Color32::from_rgb(241, 238, 232)),
                    ];
                    for (tone, label, swatch) in tones {
                        let active = app.state.settings.theme_tone == tone;
                        let (r, resp) = ui.allocate_exact_size(vec2(114.0, 36.0), Sense::click());
                        ui.painter().rect_filled(
                            r,
                            CornerRadius::same(8),
                            if active { p.active_tab } else { p.input },
                        );
                        ui.painter().rect_stroke(
                            r,
                            CornerRadius::same(8),
                            Stroke::new(
                                if active { 1.5 } else { 1.0 },
                                if active { p.accent } else { p.border },
                            ),
                            StrokeKind::Inside,
                        );
                        let dot_c = pos2(r.left() + 16.0, r.center().y);
                        ui.painter().circle_filled(dot_c, 7.5, swatch);
                        ui.painter()
                            .circle_stroke(dot_c, 7.5, Stroke::new(1.0, p.border_strong));
                        ui.painter().text(
                            pos2(r.left() + 31.0, r.center().y),
                            Align2::LEFT_CENTER,
                            label,
                            FontId::proportional(12.0),
                            p.text_primary,
                        );
                        if resp.on_hover_cursor(CursorIcon::PointingHand).clicked() {
                            app.state.settings.theme_tone = tone;
                            dirty = true;
                        }
                    }
                });

                ui.add_space(16.0);
                hairline_divider(ui, p.border);
                ui.add_space(14.0);

                ui.label(
                    RichText::new("Accent color")
                        .size(13.5)
                        .strong()
                        .color(p.text_primary),
                );
                ui.add_space(10.0);
                ui.horizontal_wrapped(|ui| {
                    ui.spacing_mut().item_spacing = vec2(10.0, 8.0);
                    let accents = [
                        (
                            AccentColor::Default,
                            "Neutral",
                            if p.is_dark {
                                Color32::from_rgb(242, 243, 245)
                            } else {
                                Color32::from_rgb(23, 26, 33)
                            },
                        ),
                        (AccentColor::Blue, "Blue", Color32::from_rgb(59, 130, 246)),
                        (AccentColor::Emerald, "Emerald", Color32::from_rgb(16, 185, 129)),
                        (AccentColor::Indigo, "Indigo", Color32::from_rgb(99, 102, 241)),
                        (AccentColor::Amber, "Amber", Color32::from_rgb(217, 119, 6)),
                        (AccentColor::Rose, "Rose", Color32::from_rgb(225, 29, 72)),
                    ];
                    for (acc, label, color) in accents {
                        let active = app.state.settings.accent_color == acc;
                        let (r, resp) = ui.allocate_exact_size(vec2(92.0, 32.0), Sense::click());
                        ui.painter().rect_filled(
                            r,
                            CornerRadius::same(8),
                            if active { p.active_tab } else { p.input },
                        );
                        ui.painter().rect_stroke(
                            r,
                            CornerRadius::same(8),
                            Stroke::new(
                                if active { 1.5 } else { 1.0 },
                                if active { color } else { p.border },
                            ),
                            StrokeKind::Inside,
                        );
                        ui.painter()
                            .circle_filled(pos2(r.left() + 15.0, r.center().y), 6.5, color);
                        ui.painter().text(
                            pos2(r.left() + 28.0, r.center().y),
                            Align2::LEFT_CENTER,
                            label,
                            FontId::proportional(12.0),
                            p.text_primary,
                        );
                        if resp.on_hover_cursor(CursorIcon::PointingHand).clicked() {
                            app.state.settings.accent_color = acc;
                            dirty = true;
                        }
                    }
                });
            });

            ui.add_space(14.0);

            // Layout & toolbar toggles card
            card_frame(p, 18, 12).show(ui, |ui| {
                ui.set_width(ui.available_width());
                ui.horizontal_centered(|ui| {
                    ui.label(
                        RichText::new("Font size")
                            .size(13.5)
                            .color(p.text_primary),
                    );
                    ui.with_layout(Layout::right_to_left(Align::Center), |ui| {
                        ui.label(
                            RichText::new(format!("{:.0} px", app.state.settings.font_size_px))
                                .size(12.5)
                                .color(p.text_muted),
                        );
                        dirty |= ui
                            .add(
                                egui::Slider::new(
                                    &mut app.state.settings.font_size_px,
                                    12.0..=18.0,
                                )
                                .show_value(false),
                            )
                            .changed();
                    });
                });

                for (title, desc, flag) in [
                    (
                        "Show Home button",
                        "Display the Home icon in the top navigation bar.",
                        0u8,
                    ),
                    (
                        "Show Bookmarks bar",
                        "Keep your Bookmarks Bar pinned below the toolbar.",
                        1u8,
                    ),
                    (
                        "Show Extensions shortcut",
                        "Show the extensions icon in the top toolbar.",
                        2u8,
                    ),
                    (
                        "Show Downloads shortcut",
                        "Show the downloads icon in the top toolbar.",
                        3u8,
                    ),
                    (
                        "Always show full URLs",
                        "Display complete paths and protocols in the address bar.",
                        4u8,
                    ),
                    (
                        "Compact mode",
                        "Tighten toolbar height and sidebar row spacing.",
                        5u8,
                    ),
                ] {
                    ui.add_space(10.0);
                    hairline_divider(ui, p.border);
                    ui.add_space(10.0);
                    let target = match flag {
                        0 => &mut app.state.settings.show_home_button,
                        1 => &mut app.state.settings.show_bookmarks_bar,
                        2 => &mut app.state.settings.show_toolbar_extensions,
                        3 => &mut app.state.settings.show_toolbar_downloads,
                        4 => &mut app.state.settings.show_full_url,
                        _ => &mut app.state.settings.compact_mode,
                    };
                    dirty |= setting_toggle_row(ui, title, desc, target, p);
                }

                ui.add_space(10.0);
                hairline_divider(ui, p.border);
                ui.add_space(10.0);

                ui.horizontal_centered(|ui| {
                    ui.label(
                        RichText::new("Sidebar position")
                            .size(13.5)
                            .color(p.text_primary),
                    );
                    ui.with_layout(Layout::right_to_left(Align::Center), |ui| {
                        ui.spacing_mut().item_spacing.x = 6.0;
                        for (pos, label) in [
                            (SidebarPosition::Right, "Right"),
                            (SidebarPosition::Left, "Left"),
                        ] {
                            let active = app.state.settings.sidebar_position == pos;
                            if ui
                                .add(
                                    egui::Button::new(RichText::new(label).size(12.0).color(
                                        if active { p.btn_fg } else { p.text_secondary },
                                    ))
                                    .fill(if active { p.btn_bg } else { p.chip })
                                    .corner_radius(CornerRadius::same(6)),
                                )
                                .on_hover_cursor(CursorIcon::PointingHand)
                                .clicked()
                            {
                                app.state.settings.sidebar_position = pos;
                                dirty = true;
                            }
                        }
                    });
                });

                ui.add_space(10.0);
                hairline_divider(ui, p.border);
                ui.add_space(10.0);

                ui.horizontal_centered(|ui| {
                    ui.label(
                        RichText::new("Tab close buttons")
                            .size(13.5)
                            .color(p.text_primary),
                    );
                    ui.with_layout(Layout::right_to_left(Align::Center), |ui| {
                        ui.spacing_mut().item_spacing.x = 6.0;
                        for (b, label) in [
                            (TabCloseBehavior::Always, "Always"),
                            (TabCloseBehavior::Hover, "On hover"),
                            (TabCloseBehavior::Active, "Active only"),
                        ] {
                            let active = app.state.settings.tab_close_behavior == b;
                            if ui
                                .add(
                                    egui::Button::new(RichText::new(label).size(12.0).color(
                                        if active { p.btn_fg } else { p.text_secondary },
                                    ))
                                    .fill(if active { p.btn_bg } else { p.chip })
                                    .corner_radius(CornerRadius::same(6)),
                                )
                                .on_hover_cursor(CursorIcon::PointingHand)
                                .clicked()
                            {
                                app.state.settings.tab_close_behavior = b;
                                dirty = true;
                            }
                        }
                    });
                });

                ui.add_space(14.0);
                if secondary_button(ui, "Reset theme to default", p).clicked() {
                    let d = BrowserSettings::default();
                    app.state.settings.theme_mode = d.theme_mode;
                    app.state.settings.theme_tone = d.theme_tone;
                    app.state.settings.accent_color = d.accent_color;
                    app.state.settings.font_size_px = d.font_size_px;
                    app.state.settings.compact_mode = d.compact_mode;
                    dirty = true;
                    app.notify("Theme reset to default");
                }
            });
        }

        SettingsTab::SearchEngine => {
            section_title(
                ui,
                "Search Engine",
                "Configure the default private search engine used in the address bar.",
                p,
            );
            card_frame(p, 18, 12).show(ui, |ui| {
                ui.set_width(ui.available_width());
                key_value_row(
                    ui,
                    "Default search engine",
                    &app.state.settings.search_engine,
                    p,
                );
                ui.add_space(10.0);
                hairline_divider(ui, p.border);
                ui.add_space(10.0);
                key_value_row(ui, "API endpoint", crate::FOGSER_SEARCH_API_URL, p);
                ui.add_space(10.0);
                hairline_divider(ui, p.border);
                ui.add_space(10.0);
                dirty |= setting_toggle_row(
                    ui,
                    "Show search suggestions",
                    "Offer matching query completions while typing.",
                    &mut app.state.settings.show_search_suggestions,
                    p,
                );
                ui.add_space(10.0);
                hairline_divider(ui, p.border);
                ui.add_space(10.0);
                dirty |= setting_toggle_row(
                    ui,
                    "Address bar search shortcuts",
                    "Send non-URL keywords straight to Fogser Search.",
                    &mut app.state.settings.address_bar_shortcuts,
                    p,
                );
            });
        }

        SettingsTab::Privacy => {
            section_title(
                ui,
                "Privacy & Security",
                "Control tracking protection, HTTPS enforcement, and local browsing data.",
                p,
            );
            card_frame(p, 18, 12).show(ui, |ui| {
                ui.set_width(ui.available_width());
                dirty |= setting_toggle_row(
                    ui,
                    "Block third-party cookies",
                    "Prevent cross-site tracking cookies across tabs.",
                    &mut app.state.settings.block_third_party_cookies,
                    p,
                );
                ui.add_space(10.0);
                hairline_divider(ui, p.border);
                ui.add_space(10.0);
                dirty |= setting_toggle_row(
                    ui,
                    "HTTPS-Only Mode",
                    "Automatically upgrade http:// links to encrypted https://.",
                    &mut app.state.settings.https_only_mode,
                    p,
                );
                ui.add_space(10.0);
                hairline_divider(ui, p.border);
                ui.add_space(10.0);
                dirty |= setting_toggle_row(
                    ui,
                    "Send \"Do Not Track\" request",
                    "Include a DNT header with browsing requests.",
                    &mut app.state.settings.send_do_not_track,
                    p,
                );
                ui.add_space(10.0);
                hairline_divider(ui, p.border);
                ui.add_space(10.0);
                dirty |= setting_toggle_row(
                    ui,
                    "Clear browsing data on exit",
                    "Erase local history whenever Fogser closes.",
                    &mut app.state.settings.clear_data_on_exit,
                    p,
                );
                ui.add_space(14.0);
                hairline_divider(ui, p.border);
                ui.add_space(14.0);
                if danger_button(ui, "Clear browsing data", p).clicked() {
                    app.state.history.clear();
                    app.state.downloads.clear();
                    dirty = true;
                    app.notify("Browsing data cleared");
                }
            });
        }

        SettingsTab::Downloads => {
            section_title(
                ui,
                "Downloads",
                "Manage default download location and completion prompts.",
                p,
            );
            card_frame(p, 18, 12).show(ui, |ui| {
                ui.set_width(ui.available_width());
                key_value_row(
                    ui,
                    "Default location",
                    &app.state.settings.download_location,
                    p,
                );
                ui.add_space(10.0);
                hairline_divider(ui, p.border);
                ui.add_space(10.0);
                dirty |= setting_toggle_row(
                    ui,
                    "Ask where to save each file",
                    "Prompt for a destination folder before downloading.",
                    &mut app.state.settings.ask_where_to_save,
                    p,
                );
                ui.add_space(10.0);
                hairline_divider(ui, p.border);
                ui.add_space(10.0);
                dirty |= setting_toggle_row(
                    ui,
                    "Notify when downloads finish",
                    "Display a brief notice once a file download completes.",
                    &mut app.state.settings.notify_downloads,
                    p,
                );
            });
        }

        SettingsTab::System => {
            section_title(
                ui,
                "System",
                "Tune performance, memory efficiency, and background behavior.",
                p,
            );
            card_frame(p, 18, 12).show(ui, |ui| {
                ui.set_width(ui.available_width());
                dirty |= setting_toggle_row(
                    ui,
                    "Memory Saver",
                    "Reclaim memory from inactive background tabs.",
                    &mut app.state.settings.memory_saver,
                    p,
                );
                ui.add_space(10.0);
                hairline_divider(ui, p.border);
                ui.add_space(10.0);
                dirty |= setting_toggle_row(
                    ui,
                    "Energy Saver",
                    "Limit visual background activity on battery power.",
                    &mut app.state.settings.energy_saver,
                    p,
                );
                ui.add_space(10.0);
                hairline_divider(ui, p.border);
                ui.add_space(10.0);
                dirty |= setting_toggle_row(
                    ui,
                    "Hardware acceleration",
                    "Use available graphics acceleration for smoother scrolling.",
                    &mut app.state.settings.hardware_acceleration,
                    p,
                );
                ui.add_space(10.0);
                hairline_divider(ui, p.border);
                ui.add_space(10.0);
                dirty |= setting_toggle_row(
                    ui,
                    "Continue running background apps",
                    "Keep background tasks active when all windows are closed.",
                    &mut app.state.settings.background_apps,
                    p,
                );
            });
        }

        SettingsTab::About => {
            section_title(
                ui,
                "About Fogser",
                "Release information and browser defaults.",
                p,
            );
            card_frame(p, 24, 12).show(ui, |ui| {
                ui.set_width(ui.available_width());
                ui.horizontal_centered(|ui| {
                    let (box_r, _) = ui.allocate_exact_size(Vec2::splat(54.0), Sense::hover());
                    ui.painter()
                        .rect_filled(box_r, CornerRadius::same(13), p.chip);
                    ui.painter().rect_stroke(
                        box_r,
                        CornerRadius::same(13),
                        Stroke::new(1.0, p.border_strong),
                        StrokeKind::Inside,
                    );
                    draw_fogser_logo(ui.painter(), box_r.shrink(11.0), p.text_primary);
                    ui.add_space(12.0);
                    ui.vertical(|ui| {
                        ui.label(
                            RichText::new("Fogser Browser")
                                .size(20.0)
                                .strong()
                                .color(p.text_primary),
                        );
                        ui.label(
                            RichText::new("Version 1.4.2 (Official Build) 64-bit")
                                .size(13.0)
                                .color(p.text_secondary),
                        );
                    });
                });

                ui.add_space(16.0);
                hairline_divider(ui, p.border);
                ui.add_space(14.0);

                ui.label(
                    RichText::new(
                        "Fogser is up to date. Designed for fast, calm, private everyday browsing with built-in Fogser Search.",
                    )
                    .size(13.0)
                    .color(p.text_secondary),
                );
                ui.add_space(16.0);

                ui.horizontal(|ui| {
                    ui.spacing_mut().item_spacing.x = 10.0;
                    if primary_button(ui, "Check for updates", p).clicked() {
                        app.notify("Fogser is up to date (v1.4.2)");
                    }
                    if secondary_button(ui, "Reset settings to default", p).clicked() {
                        app.state.settings = BrowserSettings::default();
                        dirty = true;
                        app.notify("Settings reset to default");
                    }
                });
            });
        }
    }

    dirty
}

fn key_value_row(ui: &mut egui::Ui, label: &str, value: &str, p: &Palette) {
    ui.horizontal_centered(|ui| {
        ui.label(RichText::new(label).size(13.5).color(p.text_primary));
        ui.with_layout(Layout::right_to_left(Align::Center), |ui| {
            Frame::new()
                .fill(p.chip)
                .corner_radius(CornerRadius::same(6))
                .inner_margin(Margin::symmetric(10, 4))
                .show(ui, |ui| {
                    ui.label(RichText::new(value).size(12.0).color(p.text_secondary));
                });
        });
    });
}
