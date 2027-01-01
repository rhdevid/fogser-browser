use eframe::egui::{self, Color32, FontId, Stroke};

use crate::models::{AccentColor, BrowserSettings, FontFamilyPref, ThemeMode, ThemeTone};

pub struct Palette {
    pub is_dark: bool,
    pub window: Color32,
    pub sidebar: Color32,
    pub toolbar: Color32,
    pub viewport: Color32,
    pub surface: Color32,
    pub surface_hover: Color32,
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
    pub verified_fg: Color32,
    pub danger_fg: Color32,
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
                    window: Color32::from_rgb(13, 14, 16),
                    sidebar: Color32::from_rgb(9, 10, 12),
                    toolbar: Color32::from_rgb(16, 17, 19),
                    viewport: Color32::from_rgb(13, 14, 16),
                    surface: Color32::from_rgb(21, 22, 25),
                    surface_hover: Color32::from_rgb(30, 32, 36),
                    input: Color32::from_rgb(23, 24, 27),
                    active_tab: Color32::from_rgb(31, 33, 38),
                    chip: Color32::from_rgba_unmultiplied(255, 255, 255, 16),
                    border: Color32::from_rgba_unmultiplied(255, 255, 255, 18),
                    border_strong: Color32::from_rgba_unmultiplied(255, 255, 255, 36),
                    text_primary: Color32::from_rgb(242, 243, 245),
                    text_secondary: Color32::from_rgb(199, 203, 210),
                    text_muted: Color32::from_rgb(131, 136, 146),
                    btn_bg: Color32::from_rgb(242, 243, 245),
                    btn_fg: Color32::from_rgb(17, 18, 20),
                    accent: Color32::from_rgb(242, 243, 245),
                    verified_fg: Color32::from_rgb(52, 211, 153),
                    danger_fg: Color32::from_rgb(252, 165, 165),
                },
                ThemeTone::Slate => Self {
                    is_dark: true,
                    window: Color32::from_rgb(23, 25, 29),
                    sidebar: Color32::from_rgb(20, 22, 26),
                    toolbar: Color32::from_rgb(26, 29, 34),
                    viewport: Color32::from_rgb(23, 25, 29),
                    surface: Color32::from_rgb(33, 36, 42),
                    surface_hover: Color32::from_rgb(42, 46, 54),
                    input: Color32::from_rgb(35, 38, 45),
                    active_tab: Color32::from_rgb(44, 49, 58),
                    chip: Color32::from_rgba_unmultiplied(255, 255, 255, 16),
                    border: Color32::from_rgba_unmultiplied(255, 255, 255, 20),
                    border_strong: Color32::from_rgba_unmultiplied(255, 255, 255, 38),
                    text_primary: Color32::from_rgb(242, 243, 245),
                    text_secondary: Color32::from_rgb(199, 203, 210),
                    text_muted: Color32::from_rgb(138, 144, 155),
                    btn_bg: Color32::from_rgb(242, 243, 245),
                    btn_fg: Color32::from_rgb(17, 18, 20),
                    accent: Color32::from_rgb(242, 243, 245),
                    verified_fg: Color32::from_rgb(52, 211, 153),
                    danger_fg: Color32::from_rgb(252, 165, 165),
                },
                ThemeTone::Midnight => Self {
                    is_dark: true,
                    window: Color32::from_rgb(14, 19, 29),
                    sidebar: Color32::from_rgb(11, 15, 23),
                    toolbar: Color32::from_rgb(17, 23, 35),
                    viewport: Color32::from_rgb(15, 20, 32),
                    surface: Color32::from_rgb(22, 29, 43),
                    surface_hover: Color32::from_rgb(31, 41, 59),
                    input: Color32::from_rgb(24, 32, 48),
                    active_tab: Color32::from_rgb(34, 45, 66),
                    chip: Color32::from_rgba_unmultiplied(255, 255, 255, 16),
                    border: Color32::from_rgba_unmultiplied(255, 255, 255, 20),
                    border_strong: Color32::from_rgba_unmultiplied(255, 255, 255, 38),
                    text_primary: Color32::from_rgb(242, 243, 245),
                    text_secondary: Color32::from_rgb(199, 208, 224),
                    text_muted: Color32::from_rgb(132, 146, 170),
                    btn_bg: Color32::from_rgb(242, 243, 245),
                    btn_fg: Color32::from_rgb(14, 19, 29),
                    accent: Color32::from_rgb(96, 165, 250),
                    verified_fg: Color32::from_rgb(52, 211, 153),
                    danger_fg: Color32::from_rgb(252, 165, 165),
                },
                _ => Self {
                    is_dark: true,
                    window: Color32::from_rgb(18, 19, 21),
                    sidebar: Color32::from_rgb(17, 18, 20),
                    toolbar: Color32::from_rgb(22, 23, 25),
                    viewport: Color32::from_rgb(19, 20, 22),
                    surface: Color32::from_rgb(29, 30, 33),
                    surface_hover: Color32::from_rgb(37, 39, 43),
                    input: Color32::from_rgb(31, 32, 35),
                    active_tab: Color32::from_rgb(38, 40, 44),
                    chip: Color32::from_rgba_unmultiplied(255, 255, 255, 15),
                    border: Color32::from_rgba_unmultiplied(255, 255, 255, 18),
                    border_strong: Color32::from_rgba_unmultiplied(255, 255, 255, 36),
                    text_primary: Color32::from_rgb(242, 243, 245),
                    text_secondary: Color32::from_rgb(199, 203, 210),
                    text_muted: Color32::from_rgb(131, 136, 146),
                    btn_bg: Color32::from_rgb(242, 243, 245),
                    btn_fg: Color32::from_rgb(17, 18, 20),
                    accent: Color32::from_rgb(242, 243, 245),
                    verified_fg: Color32::from_rgb(52, 211, 153),
                    danger_fg: Color32::from_rgb(252, 165, 165),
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
                    input: Color32::from_rgb(241, 243, 246),
                    active_tab: Color32::from_rgb(228, 231, 236),
                    chip: Color32::from_rgba_unmultiplied(15, 23, 42, 14),
                    border: Color32::from_rgba_unmultiplied(15, 23, 42, 23),
                    border_strong: Color32::from_rgba_unmultiplied(15, 23, 42, 41),
                    text_primary: Color32::from_rgb(20, 23, 29),
                    text_secondary: Color32::from_rgb(67, 74, 87),
                    text_muted: Color32::from_rgb(103, 112, 128),
                    btn_bg: Color32::from_rgb(23, 26, 33),
                    btn_fg: Color32::from_rgb(248, 249, 251),
                    accent: Color32::from_rgb(23, 26, 33),
                    verified_fg: Color32::from_rgb(4, 120, 87),
                    danger_fg: Color32::from_rgb(220, 38, 38),
                },
                ThemeTone::Stone => Self {
                    is_dark: false,
                    window: Color32::from_rgb(245, 243, 239),
                    sidebar: Color32::from_rgb(237, 234, 228),
                    toolbar: Color32::from_rgb(250, 248, 245),
                    viewport: Color32::from_rgb(247, 245, 241),
                    surface: Color32::from_rgb(255, 255, 255),
                    surface_hover: Color32::from_rgb(240, 237, 231),
                    input: Color32::from_rgb(236, 233, 227),
                    active_tab: Color32::from_rgb(224, 219, 211),
                    chip: Color32::from_rgba_unmultiplied(15, 23, 42, 14),
                    border: Color32::from_rgba_unmultiplied(15, 23, 42, 24),
                    border_strong: Color32::from_rgba_unmultiplied(15, 23, 42, 42),
                    text_primary: Color32::from_rgb(28, 25, 23),
                    text_secondary: Color32::from_rgb(68, 64, 60),
                    text_muted: Color32::from_rgb(120, 113, 108),
                    btn_bg: Color32::from_rgb(28, 25, 23),
                    btn_fg: Color32::from_rgb(250, 248, 245),
                    accent: Color32::from_rgb(28, 25, 23),
                    verified_fg: Color32::from_rgb(4, 120, 87),
                    danger_fg: Color32::from_rgb(220, 38, 38),
                },
                _ => Self {
                    is_dark: false,
                    window: Color32::from_rgb(247, 248, 250),
                    sidebar: Color32::from_rgb(240, 242, 245),
                    toolbar: Color32::from_rgb(255, 255, 255),
                    viewport: Color32::from_rgb(248, 249, 251),
                    surface: Color32::from_rgb(255, 255, 255),
                    surface_hover: Color32::from_rgb(241, 243, 246),
                    input: Color32::from_rgb(239, 241, 244),
                    active_tab: Color32::from_rgb(228, 231, 236),
                    chip: Color32::from_rgba_unmultiplied(15, 23, 42, 14),
                    border: Color32::from_rgba_unmultiplied(15, 23, 42, 23),
                    border_strong: Color32::from_rgba_unmultiplied(15, 23, 42, 41),
                    text_primary: Color32::from_rgb(20, 23, 29),
                    text_secondary: Color32::from_rgb(67, 74, 87),
                    text_muted: Color32::from_rgb(103, 112, 128),
                    btn_bg: Color32::from_rgb(23, 26, 33),
                    btn_fg: Color32::from_rgb(248, 249, 251),
                    accent: Color32::from_rgb(23, 26, 33),
                    verified_fg: Color32::from_rgb(4, 120, 87),
                    danger_fg: Color32::from_rgb(220, 38, 38),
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
    visuals.widgets.noninteractive.bg_stroke = Stroke::new(1.0, p.border);
    visuals.widgets.noninteractive.fg_stroke = Stroke::new(1.0, p.text_secondary);
    visuals.widgets.inactive.bg_fill = p.input;
    visuals.widgets.inactive.weak_bg_fill = p.chip;
    visuals.widgets.inactive.bg_stroke = Stroke::new(1.0, p.border);
    visuals.widgets.inactive.fg_stroke = Stroke::new(1.0, p.text_secondary);
    visuals.widgets.hovered.bg_fill = p.surface_hover;
    visuals.widgets.hovered.bg_stroke = Stroke::new(1.0, p.border_strong);
    visuals.widgets.hovered.fg_stroke = Stroke::new(1.0, p.text_primary);
    visuals.selection.bg_fill = p.accent.linear_multiply(0.28);
    ctx.set_visuals(visuals);

    let mut style = (*ctx.style()).clone();
    let base = settings.font_size_px;
    let family = match settings.font_family {
        FontFamilyPref::Mono => egui::FontFamily::Monospace,
        _ => egui::FontFamily::Proportional,
    };
    style
        .text_styles
        .insert(egui::TextStyle::Body, FontId::new(base, family.clone()));
    style.text_styles.insert(
        egui::TextStyle::Button,
        FontId::new((base - 1.0).max(11.5), family.clone()),
    );
    style
        .text_styles
        .insert(egui::TextStyle::Heading, FontId::new(base + 10.0, family));
    ctx.set_style(style);
}
