import type {
  BookmarkFolder,
  BookmarkItem,
  BrowserSettings,
  BrowserTab,
  DownloadItem,
  ExtensionItem,
  HistoryEntry,
  ShortcutItem,
} from '../types/browser';

export const USER_AVATAR_PATH = '/src/assets/images/avatar_user_profile_1798701241170.jpg';

export const BOOKMARK_FOLDERS: ReadonlyArray<BookmarkFolder> = [
  'Bookmarks Bar',
  'Development',
  'Design Inspiration',
  'Other Bookmarks',
];

export const INITIAL_SETTINGS: BrowserSettings = {
  userName: 'Alex',
  userEmail: 'alex@fogser.local',
  offerSavePasswords: false,
  startupBehavior: 'newtab',
  language: 'English (US)',
  checkSpelling: true,
  themeMode: 'dark',
  themeTone: 'carbon',
  accentColor: 'default',
  fontFamily: 'sans',
  fontSize: 'medium',
  defaultPageZoom: 100,
  showHomeButton: true,
  showBookmarksBar: false,
  showToolbarExtensions: true,
  showToolbarDownloads: true,
  showFullUrl: true,
  compactMode: false,
  tabCloseBehavior: 'active',
  sidebarPosition: 'left',
  searchEngine: 'fogser',
  showSearchSuggestions: true,
  addressBarShortcuts: true,
  blockThirdPartyCookies: true,
  httpsOnlyMode: true,
  doNotTrack: true,
  clearDataOnExit: false,
  shieldEnabled: true,
  shieldBlockAds: true,
  shieldBlockYoutubeAds: true,
  shieldBlockCookies: true,
  downloadLocation: 'Downloads',
  askWhereToSave: false,
  showDownloadsWhenFinished: true,
  memorySaver: true,
  energySaver: false,
  hardwareAcceleration: true,
  continueBackgroundApps: false,
  windowFramed: true,
  showKeyboardHint: false,
  openShortcutsInNewTab: false,
  developerMode: false,
};

export function createNewTab(
  url = 'fogser://newtab',
  title = 'New Tab',
  defaultZoom = 100
): BrowserTab {
  return {
    id: `tab-${Date.now()}-${Math.random().toString(36).slice(2, 7)}`,
    title,
    url,
    history: [url],
    historyIndex: 0,
    zoom: defaultZoom,
    reloadKey: 0,
    isLoading: false,
  };
}

// All user data lists start empty so items only appear when added/visited/downloaded/loaded by the user.
export const INITIAL_SHORTCUTS: ShortcutItem[] = [];
export const INITIAL_BOOKMARKS: BookmarkItem[] = [];
export const INITIAL_HISTORY: HistoryEntry[] = [];
export const INITIAL_DOWNLOADS: DownloadItem[] = [];
export const INITIAL_EXTENSIONS: ExtensionItem[] = [];

export const SHORTCUT_SUGGESTIONS: Array<{ name: string; url: string }> = [
  { name: 'Wikipedia', url: 'https://www.wikipedia.org' },
  { name: 'MDN Docs', url: 'https://developer.mozilla.org' },
  { name: 'Example', url: 'https://example.com' },
  { name: 'OpenStreetMap', url: 'https://www.openstreetmap.org' },
  { name: 'GitHub', url: 'https://github.com' },
  { name: 'DuckDuckGo', url: 'https://duckduckgo.com' },
];

// Optional built-in modules the user can manually install via "Load unpacked"
export const OPTIONAL_EXTENSION_CATALOG: Array<Omit<ExtensionItem, 'id' | 'enabled'>> = [
  {
    name: 'Focus Mode',
    description: 'Dampens secondary New Tab cards so only the greeting and clock remain visible.',
    author: 'Fogser Local',
    version: '1.2.0',
    builtInKey: 'focus-mode',
  },
  {
    name: 'Quick Notes',
    description: 'Opens a lightweight side scratchpad drawer inside the browser window.',
    author: 'Fogser Local',
    version: '1.0.4',
    builtInKey: 'quick-notes',
  },
  {
    name: 'Warm Reader Tint',
    description: 'Applies a soft matte warm paper tone across internal browser pages.',
    author: 'Fogser Local',
    version: '1.1.2',
    builtInKey: 'reader-tint',
  },
  {
    name: 'Privacy Shield',
    description: 'Enforces strict no-referrer policy and sandbox attributes on embedded web frames.',
    author: 'Fogser Local',
    version: '2.0.1',
    builtInKey: 'privacy-shield',
  },
];

// Bumped to v2 so previously seeded sample items are cleared to clean empty states for existing users
export const STORAGE_KEYS = {
  tabs: 'fogser_tabs_v2',
  activeTabId: 'fogser_active_tab_v2',
  shortcuts: 'fogser_shortcuts_v2',
  bookmarks: 'fogser_bookmarks_v2',
  history: 'fogser_history_v2',
  downloads: 'fogser_downloads_v2',
  extensions: 'fogser_extensions_v2',
  settings: 'fogser_settings_v3',
  notes: 'fogser_quick_notes_v2',
  auth: 'fogser_auth_user_v1',
};
