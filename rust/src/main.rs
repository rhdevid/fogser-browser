mod app;
mod fonts;
mod models;
mod search;
mod storage;
mod theme;
mod ui;
mod utils;

use app::FogserApp;
use eframe::egui;

fn main() -> eframe::Result<()> {
    let options = eframe::NativeOptions {
        viewport: egui::ViewportBuilder::default()
            .with_title("Fogser Browser")
            .with_inner_size([1240.0, 780.0])
            .with_min_inner_size([760.0, 520.0]),
        ..Default::default()
    };

    eframe::run_native(
        "Fogser Browser",
        options,
        Box::new(|cc| Ok(Box::new(FogserApp::new(cc)))),
    )
}

// =========================================================================
// Set your Cloudflare Worker Gateway /search endpoint URL below:
pub const FOGSER_SEARCH_API_URL: &str = "https://fogser-api.verzyx.workers.dev/search";
// =========================================================================
