use serde::{Deserialize, Serialize};

use crate::utils::title_for_url;

#[derive(Serialize, Deserialize, Clone, Copy, PartialEq, Eq, Debug)]
pub enum ThemeMode {
    Dark,
    Light,
    System,
}

#[derive(Serialize, Deserialize, Clone, Copy, PartialEq, Eq, Debug)]
pub enum ThemeTone {
    Carbon,
    Obsidian,
    Slate,
    Midnight,
    Paper,
    Alabaster,
    Stone,
}

#[derive(Serialize, Deserialize, Clone, Copy, PartialEq, Eq, Debug)]
pub enum AccentColor {
    Default,
    Blue,
    Emerald,
    Indigo,
    Amber,
    Rose,
}

#[derive(Serialize, Deserialize, Clone, Copy, PartialEq, Eq, Debug)]
pub enum FontFamilyPref {
    Sans,
    System,
    Serif,
    Mono,
}

#[derive(Serialize, Deserialize, Clone, Copy, PartialEq, Eq, Debug)]
pub enum SidebarPosition {
    Left,
    Right,
}

#[derive(Serialize, Deserialize, Clone, Copy, PartialEq, Eq, Debug)]
pub enum TabCloseBehavior {
    Active,
    Hover,
    Always,
}

#[derive(Serialize, Deserialize, Clone, Copy, PartialEq, Eq, Debug)]
pub enum SettingsTab {
    Profile,
    General,
    Appearance,
    SearchEngine,
    Privacy,
    Downloads,
    System,
    About,
}

#[derive(Serialize, Deserialize, Clone, Debug)]
pub struct BrowserSettings {
    pub user_name: String,
    pub user_email: String,
    pub offer_save_passwords: bool,
    pub startup_mode: String,
    pub language: String,
    pub check_spelling: bool,
    pub theme_mode: ThemeMode,
    pub theme_tone: ThemeTone,
    pub accent_color: AccentColor,
    pub font_family: FontFamilyPref,
    pub font_size_px: f32,
    pub default_zoom: u32,
    pub show_home_button: bool,
    pub show_bookmarks_bar: bool,
    pub show_toolbar_extensions: bool,
    pub show_toolbar_downloads: bool,
    pub show_full_url: bool,
    pub compact_mode: bool,
    pub tab_close_behavior: TabCloseBehavior,
    pub sidebar_position: SidebarPosition,
    pub search_engine: String,
    pub show_search_suggestions: bool,
    pub address_bar_shortcuts: bool,
    pub block_third_party_cookies: bool,
    pub https_only_mode: bool,
    pub send_do_not_track: bool,
    pub clear_data_on_exit: bool,
    pub download_location: String,
    pub ask_where_to_save: bool,
    pub notify_downloads: bool,
    pub memory_saver: bool,
    pub energy_saver: bool,
    pub hardware_acceleration: bool,
    pub background_apps: bool,
    pub developer_mode: bool,
}

impl Default for BrowserSettings {
    fn default() -> Self {
        Self {
            user_name: "Alex".into(),
            user_email: "alex@fogser.local".into(),
            offer_save_passwords: false,
            startup_mode: "Open the New Tab page".into(),
            language: "English (US)".into(),
            check_spelling: true,
            theme_mode: ThemeMode::Dark,
            theme_tone: ThemeTone::Carbon,
            accent_color: AccentColor::Default,
            font_family: FontFamilyPref::Sans,
            font_size_px: 14.0,
            default_zoom: 100,
            show_home_button: true,
            show_bookmarks_bar: false,
            show_toolbar_extensions: true,
            show_toolbar_downloads: true,
            show_full_url: true,
            compact_mode: false,
            tab_close_behavior: TabCloseBehavior::Active,
            sidebar_position: SidebarPosition::Left,
            search_engine: "Fogser Search".into(),
            show_search_suggestions: true,
            address_bar_shortcuts: true,
            block_third_party_cookies: true,
            https_only_mode: true,
            send_do_not_track: true,
            clear_data_on_exit: false,
            download_location: "~/Downloads/Fogser".into(),
            ask_where_to_save: false,
            notify_downloads: true,
            memory_saver: true,
            energy_saver: false,
            hardware_acceleration: true,
            background_apps: false,
            developer_mode: false,
        }
    }
}

#[derive(Serialize, Deserialize, Clone, Debug)]
pub struct AuthUser {
    pub name: String,
    pub email: String,
    pub provider: String,
}

#[derive(Serialize, Deserialize, Clone, Debug)]
pub struct ShortcutItem {
    pub id: String,
    pub name: String,
    pub url: String,
}

#[derive(Serialize, Deserialize, Clone, Debug)]
pub struct BookmarkItem {
    pub id: String,
    pub title: String,
    pub url: String,
    pub folder: String,
}

#[derive(Serialize, Deserialize, Clone, Debug)]
pub struct HistoryEntry {
    pub id: String,
    pub title: String,
    pub url: String,
    pub timestamp: String,
}

#[derive(Serialize, Deserialize, Clone, Debug)]
pub struct DownloadItem {
    pub id: String,
    pub file_name: String,
    pub source: String,
    pub status: String,
    pub timestamp: String,
}

#[derive(Serialize, Deserialize, Clone, Debug)]
pub struct ExtensionItem {
    pub id: String,
    pub name: String,
    pub version: String,
    pub description: String,
    pub enabled: bool,
}

#[derive(Serialize, Deserialize, Clone, Debug)]
pub struct BrowserTab {
    pub id: u64,
    pub title: String,
    pub url: String,
    pub history: Vec<String>,
    pub history_index: usize,
    pub zoom: u32,
}

impl BrowserTab {
    pub fn new(id: u64, url: &str, zoom: u32) -> Self {
        Self {
            id,
            title: title_for_url(url),
            url: url.to_string(),
            history: vec![url.to_string()],
            history_index: 0,
            zoom,
        }
    }
}

#[derive(Serialize, Deserialize, Default)]
pub struct PersistedState {
    pub settings: BrowserSettings,
    pub auth_user: Option<AuthUser>,
    pub shortcuts: Vec<ShortcutItem>,
    pub bookmarks: Vec<BookmarkItem>,
    pub history: Vec<HistoryEntry>,
    pub downloads: Vec<DownloadItem>,
    pub extensions: Vec<ExtensionItem>,
}
