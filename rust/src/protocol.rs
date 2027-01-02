use std::borrow::Cow;

use rust_embed::RustEmbed;
use wry::http::{
    header::{ACCESS_CONTROL_ALLOW_ORIGIN, CACHE_CONTROL, CONTENT_TYPE},
    Request, Response, StatusCode,
};

/// Embeds the production Vite build (`../dist`) directly inside the Fogser binary.
#[derive(RustEmbed)]
#[folder = "../dist"]
struct FrontendAssets;

/// Serves embedded HTML, CSS, JS, fonts, and image assets over the `fogserapp://` custom protocol.
pub fn serve_app_asset(request: Request<Vec<u8>>) -> Response<Cow<'static, [u8]>> {
    let raw_path = request.uri().path();
    let trimmed = raw_path.trim_start_matches('/');
    let rel_path = if trimmed.is_empty() {
        "index.html"
    } else {
        trimmed
    };

    // Guard against path traversal attempts inside custom protocol requests.
    if rel_path.contains("..") {
        return text_response(StatusCode::BAD_REQUEST, "Invalid asset path");
    }

    if let Some(asset) = FrontendAssets::get(rel_path) {
        return build_asset_response(rel_path, asset.data);
    }

    // SPA fallback: route extensionless paths back to index.html.
    if !rel_path.contains('.') {
        if let Some(index) = FrontendAssets::get("index.html") {
            return build_asset_response("index.html", index.data);
        }
    }

    text_response(
        StatusCode::NOT_FOUND,
        "Fogser asset not found. Run `npm run build` before `cargo build --release`.",
    )
}

fn build_asset_response(path: &str, data: Cow<'static, [u8]>) -> Response<Cow<'static, [u8]>> {
    let mime = mime_for_path(path);
    let cache = if path == "index.html" {
        "no-cache"
    } else {
        "public, max-age=31536000, immutable"
    };

    Response::builder()
        .status(StatusCode::OK)
        .header(CONTENT_TYPE, mime)
        .header(CACHE_CONTROL, cache)
        .header(ACCESS_CONTROL_ALLOW_ORIGIN, "*")
        .body(data)
        .unwrap_or_else(|_| text_response(StatusCode::INTERNAL_SERVER_ERROR, "Response error"))
}

fn text_response(status: StatusCode, msg: &'static str) -> Response<Cow<'static, [u8]>> {
    Response::builder()
        .status(status)
        .header(CONTENT_TYPE, "text/plain; charset=utf-8")
        .body(Cow::Borrowed(msg.as_bytes()))
        .expect("static text response must be valid")
}

fn mime_for_path(path: &str) -> &'static str {
    let lower = path.to_ascii_lowercase();
    if lower.ends_with(".html") || lower.ends_with(".htm") {
        "text/html; charset=utf-8"
    } else if lower.ends_with(".js") || lower.ends_with(".mjs") {
        "application/javascript; charset=utf-8"
    } else if lower.ends_with(".css") {
        "text/css; charset=utf-8"
    } else if lower.ends_with(".json") {
        "application/json; charset=utf-8"
    } else if lower.ends_with(".svg") {
        "image/svg+xml"
    } else if lower.ends_with(".png") {
        "image/png"
    } else if lower.ends_with(".jpg") || lower.ends_with(".jpeg") {
        "image/jpeg"
    } else if lower.ends_with(".webp") {
        "image/webp"
    } else if lower.ends_with(".ico") {
        "image/x-icon"
    } else if lower.ends_with(".woff2") {
        "font/woff2"
    } else if lower.ends_with(".woff") {
        "font/woff"
    } else if lower.ends_with(".ttf") {
        "font/ttf"
    } else if lower.ends_with(".wasm") {
        "application/wasm"
    } else {
        "application/octet-stream"
    }
}
