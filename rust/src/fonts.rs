use std::fs;
use std::sync::Arc;

use eframe::egui::{self, ColorImage, FontData, FontDefinitions, FontFamily, FontId, TextureHandle, TextureOptions};
use image::imageops::FilterType;

/// Name of the registered semibold font family.
pub const SEMIBOLD_FAMILY: &str = "semibold";

/// Returns a crisp regular proportional `FontId`.
pub fn regular(size: f32) -> FontId {
    FontId::proportional(size)
}

/// Returns a crisp semibold/medium `FontId` for titles, wordmarks, and primary buttons.
pub fn semibold(size: f32) -> FontId {
    FontId::new(size, FontFamily::Name(SEMIBOLD_FAMILY.into()))
}

fn read_first_existing(paths: &[&str]) -> Option<Vec<u8>> {
    for p in paths {
        if let Ok(bytes) = fs::read(p) {
            if bytes.len() > 1024 {
                return Some(bytes);
            }
        }
    }
    None
}

/// Installs native OS UI fonts (Segoe UI / SF Pro / Inter / Noto Sans) so text
/// renders crisp and modern instead of egui's default thin Ubuntu-Light font.
pub fn install_fonts(ctx: &egui::Context) {
    let mut fonts = FontDefinitions::default();

    let regular_candidates: &[&str] = &[
        // Windows
        r"C:\Windows\Fonts\segoeui.ttf",
        r"C:\Windows\Fonts\arial.ttf",
        // macOS
        "/System/Library/Fonts/SFNS.ttf",
        "/System/Library/Fonts/Supplemental/Arial.ttf",
        // Linux
        "/usr/share/fonts/truetype/inter/Inter-Regular.ttf",
        "/usr/share/fonts/inter/Inter-Regular.ttf",
        "/usr/share/fonts/truetype/noto/NotoSans-Regular.ttf",
        "/usr/share/fonts/truetype/liberation/LiberationSans-Regular.ttf",
        "/usr/share/fonts/truetype/dejavu/DejaVuSans.ttf",
    ];

    let semibold_candidates: &[&str] = &[
        // Windows
        r"C:\Windows\Fonts\seguisb.ttf",
        r"C:\Windows\Fonts\segoeuib.ttf",
        r"C:\Windows\Fonts\arialbd.ttf",
        // macOS
        "/System/Library/Fonts/Supplemental/Arial Bold.ttf",
        // Linux
        "/usr/share/fonts/truetype/inter/Inter-SemiBold.ttf",
        "/usr/share/fonts/inter/Inter-SemiBold.ttf",
        "/usr/share/fonts/truetype/inter/Inter-Bold.ttf",
        "/usr/share/fonts/truetype/noto/NotoSans-Bold.ttf",
        "/usr/share/fonts/truetype/liberation/LiberationSans-Bold.ttf",
        "/usr/share/fonts/truetype/dejavu/DejaVuSans-Bold.ttf",
    ];

    let mut has_regular = false;
    if let Some(bytes) = read_first_existing(regular_candidates) {
        fonts
            .font_data
            .insert("ui_regular".into(), Arc::new(FontData::from_owned(bytes)));
        fonts
            .families
            .entry(FontFamily::Proportional)
            .or_default()
            .insert(0, "ui_regular".into());
        has_regular = true;
    }

    let mut bold_chain = Vec::new();
    if let Some(bytes) = read_first_existing(semibold_candidates) {
        fonts
            .font_data
            .insert("ui_semibold".into(), Arc::new(FontData::from_owned(bytes)));
        bold_chain.push("ui_semibold".into());
    }
    if has_regular {
        bold_chain.push("ui_regular".into());
    }
    // Keep egui's bundled font as glyph fallback (symbols, arrows, accents).
    if let Some(default_prop) = fonts.families.get(&FontFamily::Proportional) {
        for name in default_prop {
            if !bold_chain.contains(name) {
                bold_chain.push(name.clone());
            }
        }
    }
    fonts
        .families
        .insert(FontFamily::Name(SEMIBOLD_FAMILY.into()), bold_chain);

    ctx.set_fonts(fonts);
}

/// Decodes the embedded official Fogser logo PNG, crops tightly around the "F"
/// mark (removing the outer rounded-square border), converts the dark background
/// to clean smooth alpha, and uploads it as a reusable tintable texture.
pub fn load_fogser_logo_texture(ctx: &egui::Context) -> Option<TextureHandle> {
    let bytes = include_bytes!("../assets/logo_dark.png");
    let decoded = image::load_from_memory(bytes).ok()?.to_rgba8();
    let (w, h) = decoded.dimensions();
    if w < 16 || h < 16 {
        return None;
    }

    // Crop central mark region so the outer rounded border frame is excluded.
    let cx = (w as f32 * 0.22) as u32;
    let cy = (h as f32 * 0.22) as u32;
    let cw = (w as f32 * 0.56) as u32;
    let ch = (h as f32 * 0.56) as u32;
    let cropped = image::imageops::crop_imm(&decoded, cx, cy, cw, ch).to_image();

    // Find tight non-background bounding box for crisp framing.
    let (mut min_x, mut min_y, mut max_x, mut max_y) = (cw, ch, 0u32, 0u32);
    for (x, y, px) in cropped.enumerate_pixels() {
        let luma = 0.299 * px[0] as f32 + 0.587 * px[1] as f32 + 0.114 * px[2] as f32;
        if luma > 70.0 {
            min_x = min_x.min(x);
            min_y = min_y.min(y);
            max_x = max_x.max(x);
            max_y = max_y.max(y);
        }
    }

    let final_crop = if max_x > min_x && max_y > min_y {
        let pad = 6u32;
        let x0 = min_x.saturating_sub(pad);
        let y0 = min_y.saturating_sub(pad);
        let x1 = (max_x + pad).min(cw - 1);
        let y1 = (max_y + pad).min(ch - 1);
        let bw = (x1 - x0 + 1).max(1);
        let bh = (y1 - y0 + 1).max(1);
        // Make it square so aspect ratio is always preserved inside any icon box.
        let side = bw.max(bh);
        let mut sq = image::RgbaImage::new(side, side);
        let ox = (side - bw) / 2;
        let oy = (side - bh) / 2;
        for y in 0..bh {
            for x in 0..bw {
                let p = cropped.get_pixel(x0 + x, y0 + y);
                sq.put_pixel(ox + x, oy + y, *p);
            }
        }
        sq
    } else {
        cropped
    };

    // Convert luminance into smooth pure-white alpha mask (tintable per theme).
    let resized = image::imageops::resize(&final_crop, 160, 160, FilterType::Lanczos3);
    let mut rgba = Vec::with_capacity((160 * 160 * 4) as usize);
    for px in resized.pixels() {
        let luma = 0.299 * px[0] as f32 + 0.587 * px[1] as f32 + 0.114 * px[2] as f32;
        let alpha = ((luma - 54.0) / 145.0).clamp(0.0, 1.0);
        rgba.push(255);
        rgba.push(255);
        rgba.push(255);
        rgba.push((alpha * 255.0).round() as u8);
    }

    let img = ColorImage::from_rgba_unmultiplied([160, 160], &rgba);
    Some(ctx.load_texture("fogser_logo_mark", img, TextureOptions::LINEAR))
}
