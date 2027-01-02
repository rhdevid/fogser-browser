use std::borrow::Cow;

use rust_embed::RustEmbed;
use tao::{
    event::{Event, WindowEvent},
    event_loop::{ControlFlow, EventLoopBuilder},
    window::WindowBuilder,
};
use wry::{
    http::{
        header::{ACCESS_CONTROL_ALLOW_ORIGIN, CACHE_CONTROL, CONTENT_TYPE},
        Request, Response, StatusCode,
    },
    WebViewBuilder,
};

#[cfg(any(target_os = "windows", target_os = "android"))]
const APP_ORIGIN_URL: &str = "http://fogserapp.localhost/";
#[cfg(not(any(target_os = "windows", target_os = "android")))]
const APP_ORIGIN_URL: &str = "fogserapp://localhost/";

/// Hosted Fogser web search engine origin.
pub const FOGSER_WEB_SEARCH_URL: &str = "https://fogser.aurvezly.biz.id";

/// Search gateway endpoint (strictly locked to https://fogser.aurvezly.biz.id on the worker).
pub const FOGSER_SEARCH_API_URL: &str = "https://fogser-api.verzyx.workers.dev/search";

/// Embeds the production Vite frontend (`../dist`) directly inside the native Android/iOS Rust binary.
#[derive(RustEmbed)]
#[folder = "../dist"]
struct FrontendAssets;

fn serve_app_asset(request: Request<Vec<u8>>) -> Response<Cow<'static, [u8]>> {
    let raw_path = request.uri().path();
    let trimmed = raw_path.trim_start_matches('/');
    let rel_path = if trimmed.is_empty() {
        "index.html"
    } else {
        trimmed
    };

    if rel_path.contains("..") {
        return text_response(StatusCode::BAD_REQUEST, "Invalid asset path");
    }

    if let Some(asset) = FrontendAssets::get(rel_path) {
        return build_asset_response(rel_path, asset.data);
    }

    if !rel_path.contains('.') {
        if let Some(index) = FrontendAssets::get("index.html") {
            return build_asset_response("index.html", index.data);
        }
    }

    text_response(StatusCode::NOT_FOUND, "Fogser mobile asset not found.")
}

fn build_asset_response(path: &str, data: Cow<'static, [u8]>) -> Response<Cow<'static, [u8]>> {
    let cache = if path == "index.html" {
        "no-cache"
    } else {
        "public, max-age=31536000, immutable"
    };

    Response::builder()
        .status(StatusCode::OK)
        .header(CONTENT_TYPE, mime_for_path(path))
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

pub fn run() {
    let event_loop = EventLoopBuilder::new().build();
    let window = WindowBuilder::new()
        .with_title("Fogser Browser")
        .build(&event_loop)
        .expect("failed to create Fogser mobile tao window");

    let search_url_json = serde_json::to_string(FOGSER_WEB_SEARCH_URL)
        .unwrap_or_else(|_| "\"https://fogser.aurvezly.biz.id\"".into());
    let api_url_json = serde_json::to_string(FOGSER_SEARCH_API_URL)
        .unwrap_or_else(|_| "\"https://fogser-api.verzyx.workers.dev/search\"".into());
    let init_script = format!(
        "window.__FOGSER_MOBILE__ = true; window.__FOGSER_SEARCH_WEB_URL__ = {search_url_json}; window.__FOGSER_SEARCH_API_URL__ = {api_url_json};"
    );

    let _webview = WebViewBuilder::new()
        .with_custom_protocol("fogserapp".into(), move |_webview_id, request| {
            serve_app_asset(request)
        })
        .with_initialization_script(&init_script)
        .with_url(APP_ORIGIN_URL)
        .build(&window)
        .expect("failed to build Fogser mobile wry WebView");

    event_loop.run(move |event, _, control_flow| {
        *control_flow = ControlFlow::Wait;
        if let Event::WindowEvent {
            event: WindowEvent::CloseRequested,
            ..
        } = event
        {
            *control_flow = ControlFlow::Exit;
        }
    });
}

#[cfg(target_os = "android")]
fn _start_app() {
    android_logger::init_once(
        android_logger::Config::default().with_max_level(log::LevelFilter::Info),
    );
    run();
}

#[cfg(target_os = "android")]
#[no_mangle]
pub extern "C" fn _fogser_android_bindings() {
    tao::android_binding!(
        id_biz_aurvezly,
        fogser,
        WryActivity,
        wry::android_setup,
        _start_app,
        tao
    );
    wry::android_binding!(id_biz_aurvezly, fogser);
}

#[cfg(target_os = "ios")]
#[no_mangle]
pub extern "C" fn start_app() {
    run();
}
