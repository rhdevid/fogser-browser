export type InternalRoute =
  | 'fogser://newtab'
  | 'fogser://home'
  | 'fogser://search'
  | 'fogser://downloads'
  | 'fogser://bookmarks'
  | 'fogser://history'
  | 'fogser://extensions'
  | 'fogser://settings'
  | 'fogser://help';

export type AuthProvider = 'google' | 'github' | 'email';

export interface AuthUser {
  name: string;
  email: string;
  provider: AuthProvider;
  signedInAt: number;
}

export type BookmarkFolder =
  | 'Bookmarks Bar'
  | 'Development'
  | 'Design Inspiration'
  | 'Other Bookmarks';

export interface BrowserTab {
  id: string;
  title: string;
  url: string;
  history: string[];
  historyIndex: number;
  zoom: number;
  reloadKey: number;
  isLoading: boolean;
}

export interface ShortcutItem {
  id: string;
  name: string;
  url: string;
  createdAt: number;
}

export interface BookmarkItem {
  id: string;
  title: string;
  url: string;
  folder: BookmarkFolder;
  createdAt: number;
}

export interface HistoryEntry {
  id: string;
  title: string;
  url: string;
  visitedAt: number;
}

export interface DownloadItem {
  id: string;
  fileName: string;
  source: string;
  size: string;
  status: 'Completed' | 'Downloading' | 'Paused' | 'Cancelled';
  progress?: number;
  downloadedAt: number;
  exportKey?: 'single-html' | 'index-html' | 'style-css' | 'script-js' | 'bookmarks-json';
}

export interface ExtensionItem {
  id: string;
  name: string;
  description: string;
  author: string;
  version: string;
  enabled: boolean;
  builtInKey?: 'focus-mode' | 'quick-notes' | 'reader-tint' | 'privacy-shield';
}

export type SearchEngine = 'fogser' | 'duckduckgo' | 'google' | 'bing';
export type ThemeMode = 'dark' | 'light' | 'system';
export type ThemeTone = 'carbon' | 'obsidian' | 'slate' | 'midnight' | 'paper' | 'alabaster' | 'stone';
export type AccentColor = 'default' | 'blue' | 'emerald' | 'indigo' | 'amber' | 'rose';
export type FontSizeOption = 'small' | 'medium' | 'large' | 'xlarge';
export type FontFamilyOption = 'sans' | 'system' | 'serif' | 'mono';
export type SidebarPosition = 'left' | 'right';
export type TabCloseBehavior = 'active' | 'hover' | 'always';
export type StartupBehavior = 'newtab' | 'restore';

export interface BrowserSettings {
  userName: string;
  userEmail: string;
  offerSavePasswords: boolean;
  startupBehavior: StartupBehavior;
  language: string;
  checkSpelling: boolean;
  themeMode: ThemeMode;
  themeTone: ThemeTone;
  accentColor: AccentColor;
  fontFamily: FontFamilyOption;
  fontSize: FontSizeOption;
  defaultPageZoom: number;
  showHomeButton: boolean;
  showBookmarksBar: boolean;
  showToolbarExtensions: boolean;
  showToolbarDownloads: boolean;
  showFullUrl: boolean;
  compactMode: boolean;
  tabCloseBehavior: TabCloseBehavior;
  sidebarPosition: SidebarPosition;
  searchEngine: SearchEngine;
  showSearchSuggestions: boolean;
  addressBarShortcuts: boolean;
  blockThirdPartyCookies: boolean;
  httpsOnlyMode: boolean;
  doNotTrack: boolean;
  clearDataOnExit: boolean;
  shieldEnabled: boolean;
  shieldBlockAds: boolean;
  shieldBlockYoutubeAds: boolean;
  shieldBlockCookies: boolean;
  downloadLocation: string;
  askWhereToSave: boolean;
  showDownloadsWhenFinished: boolean;
  memorySaver: boolean;
  energySaver: boolean;
  hardwareAcceleration: boolean;
  continueBackgroundApps: boolean;
  windowFramed: boolean;
  showKeyboardHint: boolean;
  openShortcutsInNewTab: boolean;
  developerMode: boolean;
}
