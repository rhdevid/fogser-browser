use serde::Deserialize;
use tao::window::ResizeDirection;

/// Commands sent from the embedded React UI to the native tao + wry host via `window.ipc.postMessage`.
#[derive(Debug, Deserialize)]
#[serde(tag = "cmd", rename_all = "snake_case")]
pub enum IpcCommand {
    DragWindow,
    DragResize {
        direction: String,
    },
    Minimize,
    ToggleMaximize,
    Close,
    NewWindow {
        #[serde(default)]
        url: Option<String>,
    },
    ViewportUpdate {
        visible: bool,
        #[serde(default)]
        url: Option<String>,
        x: f64,
        y: f64,
        width: f64,
        height: f64,
        #[serde(default = "default_zoom")]
        zoom: f64,
        #[serde(default)]
        navigate: bool,
    },
    ViewportHide,
    ViewportReload,
    ViewportBack,
    ViewportForward,
    UpdateShieldSettings {
        shield_enabled: bool,
        block_ads: bool,
        block_youtube_ads: bool,
        block_cookies: bool,
    },
    SetActiveTab {
        tab_id: String,
    },
    ResetTabBlocked {
        tab_id: String,
    },
    AdBlocked {
        #[serde(default)]
        tab_id: Option<String>,
    },
}

/// Restricted messages accepted from the untrusted child `content_webview`.
#[derive(Debug, Deserialize)]
#[serde(tag = "cmd", rename_all = "snake_case")]
pub enum ContentIpcMessage {
    AdBlocked,
    UrlChanged { url: String },
}

fn default_zoom() -> f64 {
    100.0
}

pub fn parse_ipc_command(raw: &str) -> Option<IpcCommand> {
    serde_json::from_str::<IpcCommand>(raw).ok()
}

pub fn parse_content_ipc(raw: &str) -> Option<ContentIpcMessage> {
    serde_json::from_str::<ContentIpcMessage>(raw).ok()
}

pub fn parse_resize_direction(dir: &str) -> Option<ResizeDirection> {
    match dir {
        "n" => Some(ResizeDirection::North),
        "s" => Some(ResizeDirection::South),
        "e" => Some(ResizeDirection::East),
        "w" => Some(ResizeDirection::West),
        "ne" => Some(ResizeDirection::NorthEast),
        "nw" => Some(ResizeDirection::NorthWest),
        "se" => Some(ResizeDirection::SouthEast),
        "sw" => Some(ResizeDirection::SouthWest),
        _ => None,
    }
}
