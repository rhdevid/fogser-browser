mod ipc;
mod protocol;
mod shield;
mod webview_host;

use std::process::Command;
use std::sync::{Arc, Mutex};

use tao::dpi::LogicalSize;
use tao::event::{Event, StartCause, WindowEvent};
use tao::event_loop::{ControlFlow, EventLoopBuilder};
use tao::window::{Icon, WindowBuilder};
use wry::{PageLoadEvent, WebViewBuilder};

use crate::ipc::{parse_content_ipc, parse_ipc_command, parse_resize_direction, ContentIpcMessage, IpcCommand};
use crate::protocol::serve_app_asset;
use crate::shield::{FogserShield, ShieldConfig, CONTENT_SHIELD_BOOTSTRAP_JS};
use crate::webview_host::{make_rect, window_logical_size, WebViewHost};

#[cfg(target_os = "windows")]
const APP_ORIGIN_URL: &str = "http://fogserapp.localhost/";
#[cfg(not(target_os = "windows"))]
const APP_ORIGIN_URL: &str = "fogserapp://localhost/";

/// Hosted Fogser web search engine rendered natively inside the desktop child WebView.
pub const FOGSER_WEB_SEARCH_URL: &str = "https://fogser.aurvezly.biz.id";

#[derive(Debug)]
enum UserEvent {
    Ipc(String),
    ContentNavigated(String),
    ContentLoaded(String),
    AdBlocked { tab_id: Option<String> },
}

fn parse_cli_initial_url() -> Option<String> {
    for arg in std::env::args().skip(1) {
        if let Some(url) = arg.strip_prefix("--url=") {
            let trimmed = url.trim();
            if !trimmed.is_empty() {
                return Some(trimmed.to_string());
            }
        }
    }
    None
}

fn is_allowed_external_url(url: &str) -> bool {
    let lower = url.to_ascii_lowercase();
    lower.starts_with("http://") || lower.starts_with("https://") || lower == "about:blank"
}

fn load_window_icon() -> Option<Icon> {
    const ICON_RGBA: &[u8] = include_bytes!("../assets/icon_64.rgba");
    Icon::from_rgba(ICON_RGBA.to_vec(), 64, 64).ok()
}

fn main() -> wry::Result<()> {
    let event_loop = EventLoopBuilder::<UserEvent>::with_user_event().build();
    let proxy_ipc = event_loop.create_proxy();
    let proxy_nav = event_loop.create_proxy();
    let proxy_nav_block = event_loop.create_proxy();
    let proxy_content_ipc = event_loop.create_proxy();
    let proxy_load = event_loop.create_proxy();

    let shield = Arc::new(Mutex::new(FogserShield::new()));
    let current_source_url = Arc::new(Mutex::new(String::from("about:blank")));

    let window = WindowBuilder::new()
        .with_title("Fogser Browser")
        .with_window_icon(load_window_icon())
        .with_decorations(false)
        .with_resizable(true)
        .with_inner_size(LogicalSize::new(1280.0, 800.0))
        .with_min_inner_size(LogicalSize::new(760.0, 520.0))
        .build(&event_loop)
        .expect("failed to create frameless Fogser window");

    let (init_w, init_h) = window_logical_size(&window);
    let host = WebViewHost::new(&window);

    // Expose native desktop flag, optional CLI `--url=...`, and hosted search URL before React boots.
    let cli_url_json = serde_json::to_string(&parse_cli_initial_url()).unwrap_or_else(|_| "null".into());
    let search_url_json = serde_json::to_string(FOGSER_WEB_SEARCH_URL)
        .unwrap_or_else(|_| "\"https://fogser.aurvezly.biz.id\"".into());
    let init_script = format!(
        "window.__FOGSER_DESKTOP__ = true; window.__FOGSER_INITIAL_URL__ = {cli_url_json}; window.__FOGSER_SEARCH_WEB_URL__ = {search_url_json};"
    );

    // Primary UI WebView: renders the entire frameless Fogser HTML/CSS/JS React shell.
    #[cfg_attr(not(debug_assertions), allow(unused_mut))]
    let mut ui_builder = WebViewBuilder::new()
        .with_background_color((13, 14, 16, 255))
        .with_custom_protocol("fogserapp".into(), move |_webview_id, request| {
            serve_app_asset(request)
        })
        .with_initialization_script(&init_script)
        .with_ipc_handler(move |request| {
            let _ = proxy_ipc.send_event(UserEvent::Ipc(request.into_body()));
        })
        .with_bounds(make_rect(0.0, 0.0, init_w, init_h))
        .with_url(APP_ORIGIN_URL);
    #[cfg(debug_assertions)]
    {
        ui_builder = ui_builder.with_devtools(true);
    }

    let ui_webview = host.build_child(ui_builder, &window)?;

    // Build initial Shield config + bootstrap script (SPA URL observer, fetch/XHR blocker,
    // cosmetic ad cleaner, YouTube ad-skipper, and cookie consent pop-up blocker).
    let content_init_script = {
        let guard = shield.lock().expect("shield mutex poisoned");
        format!("{}\n{}", guard.apply_config_script(), CONTENT_SHIELD_BOOTSTRAP_JS)
    };

    let shield_for_nav = Arc::clone(&shield);
    let source_for_nav = Arc::clone(&current_source_url);

    // Secondary child WebView: renders fogser.aurvezly.biz.id & external websites natively
    // with pure-Rust EasyList host/path blocking and isolated content IPC.
    #[cfg_attr(not(debug_assertions), allow(unused_mut))]
    let mut content_builder = WebViewBuilder::new()
        .with_visible(false)
        .with_bounds(make_rect(220.0, 52.0, (init_w - 220.0).max(1.0), (init_h - 52.0).max(1.0)))
        .with_url("about:blank")
        .with_initialization_script(&content_init_script)
        .with_ipc_handler(move |request| {
            let raw = request.into_body();
            if let Some(msg) = parse_content_ipc(&raw) {
                match msg {
                    ContentIpcMessage::AdBlocked => {
                        let _ = proxy_content_ipc.send_event(UserEvent::AdBlocked { tab_id: None });
                    }
                    ContentIpcMessage::UrlChanged { url } => {
                        if is_allowed_external_url(&url) && url != "about:blank" {
                            let _ = proxy_content_ipc.send_event(UserEvent::ContentNavigated(url));
                        }
                    }
                }
            } else if is_allowed_external_url(&raw) && raw != "about:blank" {
                let _ = proxy_content_ipc.send_event(UserEvent::ContentNavigated(raw));
            }
        })
        .with_navigation_handler(move |url| {
            if !is_allowed_external_url(&url) {
                return false;
            }
            if url != "about:blank" {
                let source = source_for_nav
                    .lock()
                    .map(|s| s.clone())
                    .unwrap_or_else(|_| String::from("about:blank"));
                let blocked = shield_for_nav
                    .lock()
                    .map(|s| s.should_block_url(&url, &source, "document"))
                    .unwrap_or(false);
                if blocked {
                    let _ = proxy_nav_block.send_event(UserEvent::AdBlocked { tab_id: None });
                    return false;
                }
                let _ = proxy_nav.send_event(UserEvent::ContentNavigated(url));
            }
            true
        })
        .with_on_page_load_handler(move |event, url| {
            if matches!(event, PageLoadEvent::Finished) && url != "about:blank" {
                let _ = proxy_load.send_event(UserEvent::ContentLoaded(url));
            }
        });
    #[cfg(debug_assertions)]
    {
        content_builder = content_builder.with_devtools(true);
    }

    let content_webview = host.build_child(content_builder, &window)?;

    let mut content_last_url = String::from("about:blank");
    let mut content_last_zoom: f64 = 100.0;
    let mut last_maximized = window.is_maximized();

    let emit_js_event = |wv: &wry::WebView, payload: serde_json::Value| {
        if let Ok(json) = serde_json::to_string(&payload) {
            let script = format!("window.__fogserNativeEvent && window.__fogserNativeEvent({json});");
            let _ = wv.evaluate_script(&script);
        }
    };

    event_loop.run(move |event, _, control_flow| {
        *control_flow = ControlFlow::Wait;

        match event {
            Event::NewEvents(StartCause::Init) => {
                let (w, h) = window_logical_size(&window);
                let _ = ui_webview.set_bounds(make_rect(0.0, 0.0, w, h));
                emit_js_event(
                    &ui_webview,
                    serde_json::json!({ "type": "maximized", "value": window.is_maximized() }),
                );
            }
            Event::WindowEvent {
                event: WindowEvent::CloseRequested,
                ..
            } => {
                *control_flow = ControlFlow::Exit;
            }
            Event::WindowEvent {
                event: WindowEvent::Resized(_),
                ..
            } => {
                let (w, h) = window_logical_size(&window);
                let _ = ui_webview.set_bounds(make_rect(0.0, 0.0, w, h));
                let is_max = window.is_maximized();
                if is_max != last_maximized {
                    last_maximized = is_max;
                    emit_js_event(
                        &ui_webview,
                        serde_json::json!({ "type": "maximized", "value": is_max }),
                    );
                }
            }
            Event::UserEvent(UserEvent::ContentNavigated(url)) => {
                content_last_url = url.clone();
                if let Ok(mut src) = current_source_url.lock() {
                    *src = url.clone();
                }
                emit_js_event(
                    &ui_webview,
                    serde_json::json!({ "type": "content_navigated", "url": url }),
                );
            }
            Event::UserEvent(UserEvent::ContentLoaded(url)) => {
                if let Ok(guard) = shield.lock() {
                    let _ = content_webview.evaluate_script(&guard.apply_config_script());
                }
                emit_js_event(
                    &ui_webview,
                    serde_json::json!({ "type": "content_loaded", "url": url }),
                );
            }
            Event::UserEvent(UserEvent::AdBlocked { tab_id }) => {
                if let Ok(mut guard) = shield.lock() {
                    let (resolved_tab_id, count) = guard.record_blocked(tab_id.as_deref());
                    emit_js_event(
                        &ui_webview,
                        serde_json::json!({
                            "type": "shield_blocked",
                            "tabId": resolved_tab_id,
                            "count": count
                        }),
                    );
                }
            }
            Event::UserEvent(UserEvent::Ipc(raw)) => {
                let Some(cmd) = parse_ipc_command(&raw) else {
                    return;
                };
                match cmd {
                    IpcCommand::DragWindow => {
                        let _ = window.drag_window();
                    }
                    IpcCommand::DragResize { direction } => {
                        if let Some(dir) = parse_resize_direction(&direction) {
                            let _ = window.drag_resize_window(dir);
                        }
                    }
                    IpcCommand::Minimize => {
                        window.set_minimized(true);
                    }
                    IpcCommand::ToggleMaximize => {
                        let next = !window.is_maximized();
                        window.set_maximized(next);
                        last_maximized = next;
                        emit_js_event(
                            &ui_webview,
                            serde_json::json!({ "type": "maximized", "value": next }),
                        );
                    }
                    IpcCommand::Close => {
                        *control_flow = ControlFlow::Exit;
                    }
                    IpcCommand::NewWindow { url } => {
                        if let Ok(exe) = std::env::current_exe() {
                            let mut proc = Command::new(exe);
                            if let Some(u) = url.filter(|s| !s.trim().is_empty()) {
                                proc.arg(format!("--url={u}"));
                            }
                            let _ = proc.spawn();
                        }
                    }
                    IpcCommand::ViewportUpdate {
                        visible,
                        url,
                        x,
                        y,
                        width,
                        height,
                        zoom,
                    } => {
                        if !visible {
                            let _ = content_webview.set_visible(false);
                            return;
                        }
                        if let Some(next_url) = url.filter(|u| is_allowed_external_url(u)) {
                            if content_last_url != next_url {
                                if let Ok(mut src) = current_source_url.lock() {
                                    *src = next_url.clone();
                                }
                                let _ = content_webview.load_url(&next_url);
                                content_last_url = next_url;
                            }
                        }
                        let _ = content_webview.set_bounds(make_rect(x, y, width, height));
                        if (content_last_zoom - zoom).abs() > 0.1 {
                            let factor = (zoom / 100.0).clamp(0.5, 2.5);
                            let _ = content_webview.zoom(factor);
                            content_last_zoom = zoom;
                        }
                        let _ = content_webview.set_visible(true);
                    }
                    IpcCommand::ViewportHide => {
                        let _ = content_webview.set_visible(false);
                    }
                    IpcCommand::ViewportReload => {
                        let _ = content_webview.evaluate_script("location.reload();");
                    }
                    IpcCommand::ViewportBack => {
                        let _ = content_webview.evaluate_script("history.back();");
                    }
                    IpcCommand::ViewportForward => {
                        let _ = content_webview.evaluate_script("history.forward();");
                    }
                    IpcCommand::UpdateShieldSettings {
                        shield_enabled,
                        block_ads,
                        block_youtube_ads,
                        block_cookies,
                    } => {
                        if let Ok(mut guard) = shield.lock() {
                            guard.update_config(ShieldConfig {
                                shield_enabled,
                                block_ads,
                                block_youtube_ads,
                                block_cookies,
                            });
                            let _ = content_webview.evaluate_script(&guard.apply_config_script());
                        }
                    }
                    IpcCommand::SetActiveTab { tab_id } => {
                        if let Ok(mut guard) = shield.lock() {
                            guard.set_active_tab(tab_id);
                        }
                    }
                    IpcCommand::ResetTabBlocked { tab_id } => {
                        if let Ok(mut guard) = shield.lock() {
                            let count = guard.reset_tab(&tab_id);
                            emit_js_event(
                                &ui_webview,
                                serde_json::json!({
                                    "type": "shield_blocked",
                                    "tabId": tab_id,
                                    "count": count
                                }),
                            );
                        }
                    }
                    IpcCommand::AdBlocked { tab_id } => {
                        if let Ok(mut guard) = shield.lock() {
                            let (resolved_tab_id, count) = guard.record_blocked(tab_id.as_deref());
                            emit_js_event(
                                &ui_webview,
                                serde_json::json!({
                                    "type": "shield_blocked",
                                    "tabId": resolved_tab_id,
                                    "count": count
                                }),
                            );
                        }
                    }
                }
            }
            _ => {}
        }
    });
}

// =========================================================================
// Search gateway endpoint (locked to https://fogser.aurvezly.biz.id on the worker):
pub const FOGSER_SEARCH_API_URL: &str = "https://fogser-api.verzyx.workers.dev/search";
// =========================================================================
