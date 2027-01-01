use eframe::egui::{self, CornerRadius, Frame, Margin, RichText, ScrollArea, Stroke};

use crate::app::FogserApp;
use crate::theme::Palette;

pub fn render(app: &mut FogserApp, ui: &mut egui::Ui, p: &Palette) {
    ScrollArea::vertical().show(ui, |ui| {
        ui.add_space(20.0);
        ui.heading(RichText::new("Help & Documentation").color(p.text_primary));
        ui.add_space(6.0);
        ui.add(
            egui::TextEdit::singleline(&mut app.help_search)
                .hint_text("Search Fogser Browser docs..."),
        );
        ui.add_space(14.0);
        let docs = [
            (
                "Fogser Search API",
                "Type keywords directly in the address bar or Home search box. Fogser hides the WebView, fetches ranked results asynchronously from FOGSER_SEARCH_API_URL, and displays the [RHDev Verified] badge for boosted domains.",
            ),
            (
                "Opening Websites (wry WebView)",
                "Enter a URL starting with https:// or http:// and press Enter, or click any search result title to open it inside the embedded wry child WebView.",
            ),
            (
                "Themes & Appearance",
                "Open Settings -> Appearance to configure Light, Dark, or System mode, 7 surface tones, 6 accent colors, font size, compact mode, sidebar position, and tab close button behavior.",
            ),
            (
                "Keyboard Shortcuts",
                "Ctrl+T (New Tab) · Ctrl+L (Focus Address Bar) · Ctrl+W (Close Tab) · Enter (Search or Navigate).",
            ),
            (
                "Local Account Profile",
                "Click the profile avatar in the top-right corner to sign in locally with Google, GitHub, or Email (persisted in fogser_state.json).",
            ),
        ];
        let q = app.help_search.to_ascii_lowercase();
        for (title, body) in docs {
            if !q.is_empty()
                && !title.to_ascii_lowercase().contains(&q)
                && !body.to_ascii_lowercase().contains(&q)
            {
                continue;
            }
            Frame::new()
                .fill(p.surface)
                .stroke(Stroke::new(1.0, p.border))
                .corner_radius(CornerRadius::same(10))
                .inner_margin(Margin::same(16))
                .show(ui, |ui| {
                    ui.label(RichText::new(title).strong().color(p.text_primary));
                    ui.add_space(4.0);
                    ui.label(RichText::new(body).size(13.0).color(p.text_secondary));
                });
            ui.add_space(8.0);
        }
    });
}
