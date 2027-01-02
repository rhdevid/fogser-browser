use tao::dpi::{LogicalPosition, LogicalSize, PhysicalSize};
use tao::window::Window;
use wry::{Rect, WebView, WebViewBuilder};

#[cfg(target_os = "linux")]
use gtk::prelude::*;
#[cfg(target_os = "linux")]
use tao::platform::unix::WindowExtUnix;
#[cfg(target_os = "linux")]
use wry::WebViewBuilderExtUnix;

/// Platform container handle keeping GTK3 `Fixed` layout alive on Linux so
/// `ui_webview` and child `content_webview` work cleanly on both X11 and Wayland.
pub struct WebViewHost {
    #[cfg(target_os = "linux")]
    fixed: gtk::Fixed,
}

impl WebViewHost {
    pub fn new(window: &Window) -> Self {
        #[cfg(target_os = "linux")]
        {
            let vbox = window
                .default_vbox()
                .expect("tao GTK window must provide default_vbox");
            let fixed = gtk::Fixed::new();
            fixed.set_hexpand(true);
            fixed.set_vexpand(true);
            vbox.set_size_request(-1, -1);
            fixed.set_size_request(-1, -1);
            vbox.pack_start(&fixed, true, true, 0);
            fixed.show();
            Self { fixed }
        }
        #[cfg(not(target_os = "linux"))]
        {
            let _ = window;
            Self {}
        }
    }

    pub fn build_child(&self, builder: WebViewBuilder<'_>, window: &Window) -> wry::Result<WebView> {
        #[cfg(target_os = "linux")]
        {
            let _ = window;
            builder.build_gtk(&self.fixed)
        }
        #[cfg(not(target_os = "linux"))]
        {
            builder.build_as_child(window)
        }
    }
}

pub fn make_rect(x: f64, y: f64, width: f64, height: f64) -> Rect {
    Rect {
        position: LogicalPosition::new(x, y).into(),
        size: LogicalSize::new(width.max(1.0), height.max(1.0)).into(),
    }
}

pub fn physical_to_logical(window: &Window, size: PhysicalSize<u32>) -> (f64, f64) {
    let scale = window.scale_factor();
    let logical = size.to_logical::<f64>(scale);
    (logical.width.max(1.0), logical.height.max(1.0))
}

pub fn window_logical_size(window: &Window) -> (f64, f64) {
    physical_to_logical(window, window.inner_size())
}
