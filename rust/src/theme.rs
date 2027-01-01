use eframe::egui::{self, Color32, CornerRadius, FontId, Stroke, Vec2};

use crate::models::{AccentColor, BrowserSettings, FontFamilyPref, ThemeMode, ThemeTone};

pub struct Palette {
    pub is_dark: bool,
    pub window: Color32,
    pub sidebar: Color32,
    pub toolbar: Color32,
    pub viewport: Color32,
    pub surface: Color32,
    pub surface_hover: Color32,
    pub hover: Color32,
    pub input: Color32,
    pub active_tab: Color32,
    pub chip: Color32,
    pub border: Color32,
    pub border_strong: Color32,
    pub text_primary: Color32,
    pub text_secondary: Color32,
    pub text_muted: Color32,
    pub btn_bg: Color32,
    pub btn_fg: Color32,
    pub accent: Color32,
    pub link_blue: Color32,
    pub verified_fg: Color32,
    pub verified_bg: Color32,
    pub danger_fg: Color32,
    pub danger_bg: Color32,
    pub backdrop: Color32,
}

impl Palette {
    pub fn from_settings(s: &BrowserSettings, system_dark: bool) -> Self {
        let is_dark = match s.theme_mode {
            ThemeMode::Dark => true,
            ThemeMode::Light => false,
            ThemeMode::System => system_dark,
        };

        let mut p = if is_dark {
            match s.theme_tone {
                ThemeTone::Obsidian => Self {
                    is_dark: true,
                    window: Color32::from_rgb(12, 13, 15),
                    sidebar: Color32::from_rgb(9, 10, 12),
                    toolbar: Color32::from_rgb(14, 15, 17),
                    viewport: Color32::from_rgb(11, 12, 14),
                    surface: Color32::from_rgb(20, 21, 24),
                    surface_hover: Color32::from_rgb(29, 31, 36),
                    hover: Color32::from_rgba_unmultiplied(255, 255, 255, 12),
                    input: Color32::from_rgb(22, 23, 27),
                    active_tab: Color32::from_rgb(31, 33, 38),
                    chip: Color32::from_rgba_unmultiplied(255, 255, 255, 18),
                    border: Color32::from_rgba_unmultiplied(255, 255, 255, 20),
                    border_strong: Color32::from_rgba_unmultiplied(255, 255, 255, 42),
                    text_primary: Color32::from_rgb(242, 243, 245),
                    text_secondary: Color32::from_rgb(198, 202, 210),
                    text_muted: Color32::from_rgb(131, 136, 146),
                    btn_bg: Color32::from_rgb(242, 243, 245),
                    btn_fg: Color32::from_rgb(17, 18, 20),
                    accent: Color32::from_rgb(242, 243, 245),
                    link_blue: Color32::from_rgb(122, 179, 255),
                    verified_fg: Color32::from_rgb(52, 211, 153),
                    verified_bg: Color32::from_rgba_unmultiplied(16, 185, 129, 28),
                    danger_fg: Color32::from_rgb(252, 165, 165),
                    danger_bg: Color32::from_rgba_unmultiplied(239, 68, 68, 28),
                    backdrop: Color32::from_rgba_unmultiplied(0, 0, 0, 150),
                },
                ThemeTone::Slate => Self {
                    is_dark: true,
                    window: Color32::from_rgb(23, 25, 29),
                    sidebar: Color32::from_rgb(20, 22, 26),
                    toolbar: Color32::from_rgb(26, 29, 34),
                    viewport: Color32::from_rgb(23, 25, 29),
                    surface: Color32::from_rgb(33, 36, 42),
                    surface_hover: Color32::from_rgb(42, 46, 54),
                    hover: Color32::from_rgba_unmultiplied(255, 255, 255, 14),
                    input: Color32::from_rgb(35, 38, 45),
                    active_tab: Color32::from_rgb(44, 49, 58),
                    chip: Color32::from_rgba_unmultiplied(255, 255, 255, 18),
                    border: Color32::from_rgba_unmultiplied(255, 255, 255, 22),
                    border_strong: Color32::from_rgba_unmultiplied(255, 255, 255, 42),
                    text_primary: Color32::from_rgb(242, 243, 245),
                    text_secondary: Color32::from_rgb(199, 203, 210),
                    text_muted: Color32::from_rgb(138, 144, 155),
                    btn_bg: Color32::from_rgb(242, 243, 245),
                    btn_fg: Color32::from_rgb(17, 18, 20),
                    accent: Color32::from_rgb(242, 243, 245),
                    link_blue: Color32::from_rgb(122, 179, 255),
                    verified_fg: Color32::from_rgb(52, 211, 153),
                    verified_bg: Color32::from_rgba_unmultiplied(16, 185, 129, 28),
                    danger_fg: Color32::from_rgb(252, 165, 165),
                    danger_bg: Color32::from_rgba_unmultiplied(239, 68, 68, 28),
                    backdrop: Color32::from_rgba_unmultiplied(0, 0, 0, 150),
                },
                ThemeTone::Midnight => Self {
                    is_dark: true,
                    window: Color32::from_rgb(14, 19, 29),
                    sidebar: Color32::from_rgb(11, 15, 23),
                    toolbar: Color32::from_rgb(17, 23, 35),
                    viewport: Color32::from_rgb(15, 20, 32),
                    surface: Color32::from_rgb(22, 29, 43),
                    surface_hover: Color32::from_rgb(31, 41, 59),
                    hover: Color32::from_rgba_unmultiplied(255, 255, 255, 14),
                    input: Color32::from_rgb(24, 32, 48),
                    active_tab: Color32::from_rgb(34, 45, 66),
                    chip: Color32::from_rgba_unmultiplied(255, 255, 255, 18),
                    border: Color32::from_rgba_unmultiplied(255, 255, 255, 22),
                    border_strong: Color32::from_rgba_unmultiplied(255, 255, 255, 42),
                    text_primary: Color32::from_rgb(242, 243, 245),
                    text_secondary: Color32::from_rgb(199, 208, 224),
                    text_muted: Color32::from_rgb(132, 146, 170),
                    btn_bg: Color32::from_rgb(242, 243, 245),
                    btn_fg: Color32::from_rgb(14, 19, 29),
                    accent: Color32::from_rgb(96, 165, 250),
                    link_blue: Color32::from_rgb(125, 185, 255),
                    verified_fg: Color32::from_rgb(52, 211, 153),
                    verified_bg: Color32::from_rgba_unmultiplied(16, 185, 129, 28),
                    danger_fg: Color32::from_rgb(252, 165, 165),
                    danger_bg: Color32::from_rgba_unmultiplied(239, 68, 68, 28),
                    backdrop: Color32::from_rgba_unmultiplied(4, 8, 16, 160),
                },
                _ => Self {
                    is_dark: true,
                    window: Color32::from_rgb(18, 19, 21),
                    sidebar: Color32::from_rgb(17, 18, 20),
                    toolbar: Color32::from_rgb(21, 22, 24),
                    viewport: Color32::from_rgb(19, 20, 22),
                    surface: Color32::from_rgb(28, 29, 32),
                    surface_hover: Color32::from_rgb(36, 38, 42),
                    hover: Color32::from_rgba_unmultiplied(255, 255, 255, 12),
                    input: Color32::from_rgb(30, 31, 35),
                    active_tab: Color32::from_rgb(38, 40, 44),
                    chip: Color32::from_rgba_unmultiplied(255, 255, 255, 16),
                    border: Color32::from_rgba_unmultiplied(255, 255, 255, 20),
                    border_strong: Color32::from_rgba_unmultiplied(255, 255, 255, 40),
                    text_primary: Color32::from_rgb(242, 243, 245),
                    text_secondary: Color32::from_rgb(196, 200, 208),
                    text_muted: Color32::from_rgb(131, 136, 146),
                    btn_bg: Color32::from_rgb(242, 243, 245),
                    btn_fg: Color32::from_rgb(17, 18, 20),
                    accent: Color32::from_rgb(242, 243, 245),
                    link_blue: Color32::from_rgb(122, 179, 255),
                    verified_fg: Color32::from_rgb(52, 211, 153),
                    verified_bg: Color32::from_rgba_unmultiplied(16, 185, 129, 28),
                    danger_fg: Color32::from_rgb(252, 165, 165),
                    danger_bg: Color32::from_rgba_unmultiplied(239, 68, 68, 28),
                    backdrop: Color32::from_rgba_unmultiplied(0, 0, 0, 148),
                },
            }
        } else {
            match s.theme_tone {
                ThemeTone::Alabaster => Self {
                    is_dark: false,
                    window: Color32::from_rgb(252, 252, 253),
                    sidebar: Color32::from_rgb(244, 245, 247),
                    toolbar: Color32::from_rgb(255, 255, 255),
                    viewport: Color32::from_rgb(255, 255, 255),
                    surface: Color32::from_rgb(247, 248, 250),
                    surface_hover: Color32::from_rgb(238, 240, 244),
                    hover: Color32::from_rgba_unmultiplied(15, 23, 42, 11),
                    input: Color32::from_rgb(241, 243, 246),
                    active_tab: Color32::from_rgb(228, 231, 236),
                    chip: Color32::from_rgba_unmultiplied(15, 23, 42, 14),
                    border: Color32::from_rgba_unmultiplied(15, 23, 42, 22),
                    border_strong: Color32::from_rgba_unmultiplied(15, 23, 42, 42),
                    text_primary: Color32::from_rgb(20, 23, 29),
                    text_secondary: Color32::from_rgb(67, 74, 87),
                    text_muted: Color32::from_rgb(103, 112, 128),
                    btn_bg: Color32::from_rgb(23, 26, 33),
                    btn_fg: Color32::from_rgb(248, 249, 251),
                    accent: Color32::from_rgb(23, 26, 33),
                    link_blue: Color32::from_rgb(29, 78, 216),
                    verified_fg: Color32::from_rgb(4, 120, 87),
                    verified_bg: Color32::from_rgba_unmultiplied(16, 185, 129, 24),
                    danger_fg: Color32::from_rgb(220, 38, 38),
                    danger_bg: Color32::from_rgba_unmultiplied(220, 38, 38, 18),
                    backdrop: Color32::from_rgba_unmultiplied(15, 23, 42, 96),
                },
                ThemeTone::Stone => Self {
                    is_dark: false,
                    window: Color32::from_rgb(245, 243, 239),
                    sidebar: Color32::from_rgb(237, 234, 228),
                    toolbar: Color32::from_rgb(250, 248, 245),
                    viewport: Color32::from_rgb(247, 245, 241),
                    surface: Color32::from_rgb(255, 255, 255),
                    surface_hover: Color32::from_rgb(240, 237, 231),
                    hover: Color32::from_rgba_unmultiplied(28, 25, 23, 11),
                    input: Color32::from_rgb(236, 233, 227),
                    active_tab: Color32::from_rgb(224, 219, 211),
                    chip: Color32::from_rgba_unmultiplied(15, 23, 42, 14),
                    border: Color32::from_rgba_unmultiplied(15, 23, 42, 22),
                    border_strong: Color32::from_rgba_unmultiplied(15, 23, 42, 42),
                    text_primary: Color32::from_rgb(28, 25, 23),
                    text_secondary: Color32::from_rgb(68, 64, 60),
                    text_muted: Color32::from_rgb(120, 113, 108),
                    btn_bg: Color32::from_rgb(28, 25, 23),
                    btn_fg: Color32::from_rgb(250, 248, 245),
                    accent: Color32::from_rgb(28, 25, 23),
                    link_blue: Color32::from_rgb(29, 78, 216),
                    verified_fg: Color32::from_rgb(4, 120, 87),
                    verified_bg: Color32::from_rgba_unmultiplied(16, 185, 129, 24),
                    danger_fg: Color32::from_rgb(220, 38, 38),
                    danger_bg: Color32::from_rgba_unmultiplied(220, 38, 38, 18),
                    backdrop: Color32::from_rgba_unmultiplied(28, 25, 23, 96),
                },
                _ => Self {
                    is_dark: false,
                    window: Color32::from_rgb(247, 248, 250),
                    sidebar: Color32::from_rgb(240, 242, 245),
                    toolbar: Color32::from_rgb(255, 255, 255),
                    viewport: Color32::from_rgb(248, 249, 251),
                    surface: Color32::from_rgb(255, 255, 255),
                    surface_hover: Color32::from_rgb(241, 243, 246),
                    hover: Color32::from_rgba_unmultiplied(15, 23, 42, 11),
                    input: Color32::from_rgb(239, 241, 244),
                    active_tab: Color32::from_rgb(228, 231, 236),
                    chip: Color32::from_rgba_unmultiplied(15, 23, 42, 14),
                    border: Color32::from_rgba_unmultiplied(15, 23, 42, 22),
                    border_strong: Color32::from_rgba_unmultiplied(15, 23, 42, 42),
                    text_primary: Color32::from_rgb(20, 23, 29),
                    text_secondary: Color32::from_rgb(67, 74, 87),
                    text_muted: Color32::from_rgb(103, 112, 128),
                    btn_bg: Color32::from_rgb(23, 26, 33),
                    btn_fg: Color32::from_rgb(248, 249, 251),
                    accent: Color32::from_rgb(23, 26, 33),
                    link_blue: Color32::from_rgb(29, 78, 216),
                    verified_fg: Color32::from_rgb(4, 120, 87),
                    verified_bg: Color32::from_rgba_unmultiplied(16, 185, 129, 24),
                    danger_fg: Color32::from_rgb(220, 38, 38),
                    danger_bg: Color32::from_rgba_unmultiplied(220, 38, 38, 18),
                    backdrop: Color32::from_rgba_unmultiplied(15, 23, 42, 96),
                },
            }
        };

        p.accent = match s.accent_color {
            AccentColor::Blue => Color32::from_rgb(59, 130, 246),
            AccentColor::Emerald => Color32::from_rgb(16, 185, 129),
            AccentColor::Indigo => Color32::from_rgb(99, 102, 241),
            AccentColor::Amber => Color32::from_rgb(217, 119, 6),
            AccentColor::Rose => Color32::from_rgb(225, 29, 72),
            AccentColor::Default => p.accent,
        };
        p
    }
}

pub fn apply_visuals(ctx: &egui::Context, settings: &BrowserSettings, p: &Palette) {
    let mut visuals = if p.is_dark {
        egui::Visuals::dark()
    } else {
        egui::Visuals::light()
    };

    visuals.panel_fill = p.viewport;
    visuals.window_fill = p.surface;
    visuals.extreme_bg_color = p.input;
    visuals.faint_bg_color = p.chip;
    visuals.hyperlink_color = p.link_blue;
    visuals.window_corner_radius = CornerRadius::same(12);
    visuals.window_stroke = Stroke::new(1.0, p.border_strong);
    visuals.menu_corner_radius = CornerRadius::same(8);

    visuals.widgets.noninteractive.bg_fill = p.surface;
    visuals.widgets.noninteractive.bg_stroke = Stroke::new(1.0, p.border);
    visuals.widgets.noninteractive.fg_stroke = Stroke::new(1.0, p.text_secondary);
    visuals.widgets.noninteractive.corner_radius = CornerRadius::same(7);

    visuals.widgets.inactive.bg_fill = p.input;
    visuals.widgets.inactive.weak_bg_fill = p.chip;
    visuals.widgets.inactive.bg_stroke = Stroke::new(1.0, p.border);
    visuals.widgets.inactive.fg_stroke = Stroke::new(1.0, p.text_secondary);
    visuals.widgets.inactive.corner_radius = CornerRadius::same(7);

    visuals.widgets.hovered.bg_fill = p.surface_hover;
    visuals.widgets.hovered.weak_bg_fill = p.hover;
    visuals.widgets.hovered.bg_stroke = Stroke::new(1.0, p.border_strong);
    visuals.widgets.hovered.fg_stroke = Stroke::new(1.0, p.text_primary);
    visuals.widgets.hovered.corner_radius = CornerRadius::same(7);

    visuals.widgets.active.bg_fill = p.active_tab;
    visuals.widgets.active.bg_stroke = Stroke::new(1.0, p.border_strong);
    visuals.widgets.active.fg_stroke = Stroke::new(1.0, p.text_primary);
    visuals.widgets.active.corner_radius = CornerRadius::same(7);

    visuals.selection.bg_fill = p.accent.linear_multiply(0.28);
    visuals.selection.stroke = Stroke::new(1.0, p.accent);

    ctx.set_visuals(visuals);

    let mut style = (*ctx.style()).clone();
    let base = settings.font_size_px;
    let family = match settings.font_family {
        FontFamilyPref::Mono => egui::FontFamily::Monospace,
        _ => egui::FontFamily::Proportional,
    };

    style.spacing.button_padding = Vec2::new(10.0, 6.0);
    style.spacing.item_spacing = Vec2::new(8.0, 6.0);
    style.spacing.scroll.floating = true;
    style.spacing.scroll.bar_width = 7.0;
    style.spacing.scroll.bar_inner_margin = 2.0;

    style
        .text_styles
        .insert(egui::TextStyle::Body, FontId::new(base, family.clone()));
    style.text_styles.insert(
        egui::TextStyle::Button,
        FontId::new((base - 1.0).max(11.5), family.clone()),
    );
    style
        .text_styles
        .insert(egui::TextStyle::Heading, FontId::new(base + 10.0, family.clone()));
    style.text_styles.insert(
        egui::TextStyle::Small,
        FontId::new((base - 2.0).max(10.5), family),
    );
    ctx.set_style(style);
}
