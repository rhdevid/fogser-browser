import { FormEvent, useCallback, useEffect, useMemo, useRef, useState } from 'react';
import {
  ArrowLeft,
  ArrowRight,
  Bookmark,
  Clock,
  Columns2,
  Copy,
  Download,
  HelpCircle,
  Home,
  LayoutGrid,
  Lock,
  Menu,
  Minus,
  Plus,
  Puzzle,
  RotateCw,
  Search,
  Settings,
  Share,
  Shield,
  ShieldOff,
  Square,
  Star,
  X,
} from 'lucide-react';
import {
  createNewTab,
  INITIAL_BOOKMARKS,
  INITIAL_DOWNLOADS,
  INITIAL_EXTENSIONS,
  INITIAL_HISTORY,
  INITIAL_SETTINGS,
  INITIAL_SHORTCUTS,
  STORAGE_KEYS,
  USER_AVATAR_PATH,
} from './data/defaults';
import type {
  AuthUser,
  BookmarkFolder,
  BookmarkItem,
  BrowserSettings,
  BrowserTab,
  DownloadItem,
  ExtensionItem,
  HistoryEntry,
  ShortcutItem,
} from './types/browser';
import {
  getDomainLabel,
  getSearchQueryFromUrl,
  getTitleForUrl,
  isInternalUrl,
  isSearchUrl,
  normalizeUrlInput,
} from './utils/url';
import { triggerFileDownload } from './utils/standaloneSource';
import {
  getInitialDesktopUrl,
  getNativeSearchWebUrl,
  isNativeDesktop,
  nativeClose,
  nativeDragResize,
  nativeDragWindow,
  nativeMinimize,
  nativeNewWindow,
  nativeResetTabBlocked,
  nativeSetActiveTab,
  nativeToggleMaximize,
  nativeUpdateShieldSettings,
  nativeViewportHide,
  nativeViewportReload,
  subscribeNativeEvents,
  type ResizeDirection,
} from './utils/nativeBridge';
import { getTranslations } from './utils/i18n';
import { FogserLogo } from './components/FogserLogo';
import { NewTabView } from './components/NewTabView';
import { AddShortcutModal } from './components/AddShortcutModal';
import { AuthModal } from './components/AuthModal';
import { FogserSearchView } from './components/FogserSearchView';
import { OfflinePage } from './components/OfflinePage';
import { PWAInstallButton } from './components/PWAInstallButton';
import { useOnlineStatus } from './hooks/useOnlineStatus';
import { WebFrameView } from './components/WebFrameView';
import {
  BookmarksView,
  DownloadsView,
  ExtensionsView,
  HelpView,
  HistoryView,
  SettingsView,
} from './components/InternalPages';

function loadJson<T>(key: string, fallback: T): T {
  try {
    const raw = window.localStorage.getItem(key);
    if (!raw) return fallback;
    return JSON.parse(raw) as T;
  } catch {
    return fallback;
  }
}

function isFogserSearchHost(parsed: URL, searchWebUrl: string): boolean {
  try {
    const base = new URL(searchWebUrl);
    const stripWww = (host: string) => host.toLowerCase().replace(/^www\./, '');
    return stripWww(parsed.hostname) === stripWww(base.hostname);
  } catch {
    return false;
  }
}

function isBlankSearchHomeUrl(url: string, searchWebUrl: string): boolean {
  const trimmed = url.trim();
  if (!trimmed) return true;
  if (isSearchUrl(trimmed)) {
    return getSearchQueryFromUrl(trimmed).trim().length === 0;
  }
  try {
    const parsed = new URL(trimmed);
    if (!isFogserSearchHost(parsed, searchWebUrl)) return false;
    const isRootPath = parsed.pathname === '' || parsed.pathname === '/';
    const hasSearchQuery = Array.from(parsed.searchParams.entries()).some(
      ([key, value]) => key !== 'q' || value.trim().length > 0
    );
    return isRootPath && !hasSearchQuery && !parsed.hash;
  } catch {
    return false;
  }
}

function formatOmniboxDisplay(url: string, showFullUrl: boolean, searchWebUrl: string): string {
  if (isBlankSearchHomeUrl(url, searchWebUrl)) return '';
  if (showFullUrl) return url;
  try {
    const parsed = new URL(url);
    if (isFogserSearchHost(parsed, searchWebUrl)) {
      const host = parsed.hostname.replace(/^www\./, '');
      return `${host}${parsed.pathname}${parsed.search}${parsed.hash}`;
    }
  } catch {
    // Fall back to domain label
  }
  return getDomainLabel(url);
}

function normalizeHostedSearchUrl(url: string, searchWebUrl: string): string {
  const trimmed = url.trim();
  if (!trimmed) return searchWebUrl;
  try {
    const parsed = new URL(trimmed);
    if (!isFogserSearchHost(parsed, searchWebUrl)) return trimmed;
    const isRoot = parsed.pathname === '' || parsed.pathname === '/';
    const onlyEmptyQ =
      parsed.search === '' || parsed.search === '?' || parsed.search === '?q=';
    if (isRoot && onlyEmptyQ && !parsed.hash) {
      return searchWebUrl;
    }
    return trimmed;
  } catch {
    return trimmed;
  }
}

export default function App() {
  const [settings, setSettings] = useState<BrowserSettings>(() => ({
    ...INITIAL_SETTINGS,
    ...loadJson<Partial<BrowserSettings>>(STORAGE_KEYS.settings, {}),
  }));
  const nativeDesktop = useMemo(() => isNativeDesktop(), []);
  const searchWebUrl = useMemo(() => getNativeSearchWebUrl(), []);
  const defaultHomeUrl = nativeDesktop ? searchWebUrl : 'fogser://newtab';
  const [tabs, setTabs] = useState<BrowserTab[]>(() => {
    const cliUrl = getInitialDesktopUrl();
    if (cliUrl) {
      return [createNewTab(cliUrl, getTitleForUrl(cliUrl))];
    }
    const desktop = isNativeDesktop();
    const home = desktop ? getNativeSearchWebUrl() : 'fogser://newtab';
    const saved = loadJson<BrowserTab[]>(STORAGE_KEYS.tabs, []);
    if (saved.length === 0) {
      return [createNewTab(home, getTitleForUrl(home))];
    }
    if (desktop) {
      return saved.map((tab) => {
        if (tab.url === 'fogser://newtab' || tab.url === 'fogser://home') {
          return {
            ...tab,
            url: home,
            title: getTitleForUrl(home),
            history: tab.history.map((h) =>
              h === 'fogser://newtab' || h === 'fogser://home' ? home : h
            ),
          };
        }
        const cleaned = normalizeHostedSearchUrl(tab.url, home);
        if (cleaned !== tab.url) {
          return { ...tab, url: cleaned, title: getTitleForUrl(cleaned) };
        }
        return tab;
      });
    }
    return saved;
  });
  const [activeTabId, setActiveTabId] = useState<string>(() => {
    return window.localStorage.getItem(STORAGE_KEYS.activeTabId) || '';
  });
  const [shortcuts, setShortcuts] = useState<ShortcutItem[]>(() =>
    loadJson(STORAGE_KEYS.shortcuts, INITIAL_SHORTCUTS)
  );
  const [bookmarks, setBookmarks] = useState<BookmarkItem[]>(() =>
    loadJson(STORAGE_KEYS.bookmarks, INITIAL_BOOKMARKS)
  );
  const [history, setHistory] = useState<HistoryEntry[]>(() =>
    loadJson(STORAGE_KEYS.history, INITIAL_HISTORY)
  );
  const [downloads, setDownloads] = useState<DownloadItem[]>(() =>
    loadJson(STORAGE_KEYS.downloads, INITIAL_DOWNLOADS)
  );
  const [extensions, setExtensions] = useState<ExtensionItem[]>(() =>
    loadJson(STORAGE_KEYS.extensions, INITIAL_EXTENSIONS)
  );
  const [authUser, setAuthUser] = useState<AuthUser | null>(() =>
    loadJson<AuthUser | null>(STORAGE_KEYS.auth, null)
  );
  const [quickNotes, setQuickNotes] = useState<string>(
    () => window.localStorage.getItem(STORAGE_KEYS.notes) || ''
  );

  // Ephemeral UI state
  const [addressDraft, setAddressDraft] = useState('');
  const [addressFocused, setAddressFocused] = useState(false);
  const [splitView, setSplitView] = useState(false);
  const [secondaryUrl, setSecondaryUrl] = useState('fogser://bookmarks');
  const [shortcutModalOpen, setShortcutModalOpen] = useState(false);
  const [authModalOpen, setAuthModalOpen] = useState(false);
  const [shareMenuOpen, setShareMenuOpen] = useState(false);
  const [shieldMenuOpen, setShieldMenuOpen] = useState(false);
  const [profileMenuOpen, setProfileMenuOpen] = useState(false);
  const [shieldBlockedByTab, setShieldBlockedByTab] = useState<Record<string, number>>({});
  const [mobileSidebarOpen, setMobileSidebarOpen] = useState(false);
  const [windowClosed, setWindowClosed] = useState(false);
  const [windowMinimized, setWindowMinimized] = useState(false);
  const [windowMaximized, setWindowMaximized] = useState(false);
  const [floatingWindowOpen, setFloatingWindowOpen] = useState(false);
  const [floatingUrl, setFloatingUrl] = useState(defaultHomeUrl);
  const [nativeSyncedUrl, setNativeSyncedUrl] = useState<{ tabId: string; url: string } | null>(null);
  const [toast, setToast] = useState<string | null>(null);
  const [avatarFailed, setAvatarFailed] = useState(false);

  const addressInputRef = useRef<HTMLInputElement>(null);
  const shareRef = useRef<HTMLDivElement>(null);
  const shieldRef = useRef<HTMLDivElement>(null);
  const profileRef = useRef<HTMLDivElement>(null);
  const toastTimerRef = useRef<number | null>(null);

  const t = useMemo(() => getTranslations(settings.language), [settings.language]);
  const onlineStatus = useOnlineStatus();

  const activeTab = useMemo(
    () => tabs.find((t) => t.id === activeTabId) || tabs[0],
    [tabs, activeTabId]
  );

  const activeTabBlockedCount = activeTab ? shieldBlockedByTab[activeTab.id] || 0 : 0;
  const totalBlockedCount = useMemo(
    () => Object.values(shieldBlockedByTab).reduce((sum, n) => sum + n, 0),
    [shieldBlockedByTab]
  );

  const focusMode = useMemo(
    () => extensions.some((e) => e.builtInKey === 'focus-mode' && e.enabled),
    [extensions]
  );
  const quickNotesEnabled = useMemo(
    () => extensions.some((e) => e.builtInKey === 'quick-notes' && e.enabled),
    [extensions]
  );
  const readerTint = useMemo(
    () => extensions.some((e) => e.builtInKey === 'reader-tint' && e.enabled),
    [extensions]
  );
  const privacyShield = useMemo(
    () =>
      settings.blockThirdPartyCookies ||
      extensions.some((e) => e.builtInKey === 'privacy-shield' && e.enabled),
    [extensions, settings.blockThirdPartyCookies]
  );

  const bookmarksBarItems = useMemo(
    () => bookmarks.filter((bm) => bm.folder === 'Bookmarks Bar'),
    [bookmarks]
  );

  // Sync persistence
  useEffect(() => {
    window.localStorage.setItem(STORAGE_KEYS.tabs, JSON.stringify(tabs));
  }, [tabs]);

  useEffect(() => {
    if (activeTab) {
      window.localStorage.setItem(STORAGE_KEYS.activeTabId, activeTab.id);
    }
  }, [activeTab]);

  useEffect(() => {
    window.localStorage.setItem(STORAGE_KEYS.shortcuts, JSON.stringify(shortcuts));
  }, [shortcuts]);

  useEffect(() => {
    window.localStorage.setItem(STORAGE_KEYS.bookmarks, JSON.stringify(bookmarks));
  }, [bookmarks]);

  useEffect(() => {
    window.localStorage.setItem(STORAGE_KEYS.history, JSON.stringify(history));
  }, [history]);

  useEffect(() => {
    window.localStorage.setItem(STORAGE_KEYS.downloads, JSON.stringify(downloads));
  }, [downloads]);

  useEffect(() => {
    window.localStorage.setItem(STORAGE_KEYS.extensions, JSON.stringify(extensions));
  }, [extensions]);

  useEffect(() => {
    window.localStorage.setItem(STORAGE_KEYS.settings, JSON.stringify(settings));
  }, [settings]);

  useEffect(() => {
    window.localStorage.setItem(STORAGE_KEYS.notes, quickNotes);
  }, [quickNotes]);

  useEffect(() => {
    if (authUser) {
      window.localStorage.setItem(STORAGE_KEYS.auth, JSON.stringify(authUser));
    } else {
      window.localStorage.removeItem(STORAGE_KEYS.auth);
    }
  }, [authUser]);

  useEffect(() => {
    const root = document.documentElement;
    const media = window.matchMedia('(prefers-color-scheme: dark)');

    const applyTheme = () => {
      const isDark =
        settings.themeMode === 'dark' ||
        (settings.themeMode === 'system' && media.matches);
      root.classList.toggle('dark', isDark);
      root.dataset.themeTone = settings.themeTone;
      root.dataset.accent = settings.accentColor;
      root.dataset.fontFamily = settings.fontFamily;
    };

    applyTheme();
    if (settings.themeMode === 'system') {
      media.addEventListener('change', applyTheme);
      return () => media.removeEventListener('change', applyTheme);
    }
    return undefined;
  }, [settings.themeMode, settings.themeTone, settings.accentColor, settings.fontFamily]);

  useEffect(() => {
    if (!addressFocused && activeTab) {
      setAddressDraft(formatOmniboxDisplay(activeTab.url, settings.showFullUrl, searchWebUrl));
    }
  }, [activeTab, addressFocused, settings.showFullUrl, searchWebUrl]);

  useEffect(() => {
    document.documentElement.lang = t.localeCode;
  }, [t.localeCode]);

  // Sync Fogser Shield configuration and active tab ID to the native Rust engine
  useEffect(() => {
    if (!nativeDesktop) return;
    nativeUpdateShieldSettings({
      shield_enabled: settings.shieldEnabled,
      block_ads: settings.shieldBlockAds,
      block_youtube_ads: settings.shieldBlockYoutubeAds,
      block_cookies: settings.shieldBlockCookies,
    });
  }, [
    nativeDesktop,
    settings.shieldEnabled,
    settings.shieldBlockAds,
    settings.shieldBlockYoutubeAds,
    settings.shieldBlockCookies,
  ]);

  useEffect(() => {
    if (!nativeDesktop || !activeTab?.id) return;
    nativeSetActiveTab(activeTab.id);
  }, [nativeDesktop, activeTab?.id]);

  useEffect(() => {
    const onPointerDown = (e: MouseEvent) => {
      if (shareRef.current && !shareRef.current.contains(e.target as Node)) {
        setShareMenuOpen(false);
      }
      if (shieldRef.current && !shieldRef.current.contains(e.target as Node)) {
        setShieldMenuOpen(false);
      }
      if (profileRef.current && !profileRef.current.contains(e.target as Node)) {
        setProfileMenuOpen(false);
      }
    };
    document.addEventListener('mousedown', onPointerDown);
    return () => document.removeEventListener('mousedown', onPointerDown);
  }, []);

  // Receive window & child WebView events from the native tao + wry host
  useEffect(() => {
    if (!nativeDesktop) return;
    const currentTabId = activeTab?.id;
    return subscribeNativeEvents((event) => {
      if (event.type === 'maximized') {
        setWindowMaximized(event.value);
      } else if (event.type === 'content_navigated' && event.url) {
        const cleanUrl = normalizeHostedSearchUrl(event.url, searchWebUrl);
        const nextTitle = getTitleForUrl(cleanUrl);
        if (currentTabId) {
          setNativeSyncedUrl({ tabId: currentTabId, url: cleanUrl });
        }
        setTabs((prev) =>
          prev.map((tab) => {
            if (tab.id !== currentTabId) return tab;
            if (normalizeHostedSearchUrl(tab.url, searchWebUrl) === cleanUrl) {
              return tab.url === cleanUrl ? tab : { ...tab, url: cleanUrl, title: nextTitle };
            }
            const nextHistory = [...tab.history.slice(0, tab.historyIndex + 1), cleanUrl];
            return {
              ...tab,
              url: cleanUrl,
              title: nextTitle,
              history: nextHistory,
              historyIndex: nextHistory.length - 1,
              isLoading: true,
            };
          })
        );
        setHistory((prev) =>
          [
            {
              id: `hist-${Date.now()}-${Math.random().toString(36).slice(2, 6)}`,
              title: nextTitle,
              url: cleanUrl,
              visitedAt: Date.now(),
            },
            ...prev.filter((item, idx) => !(idx === 0 && item.url === cleanUrl)),
          ].slice(0, 120)
        );
      } else if (event.type === 'content_loaded' && event.url) {
        const cleanUrl = normalizeHostedSearchUrl(event.url, searchWebUrl);
        if (currentTabId) {
          setNativeSyncedUrl({ tabId: currentTabId, url: cleanUrl });
        }
        setTabs((prev) =>
          prev.map((tab) => (tab.id === currentTabId ? { ...tab, isLoading: false } : tab))
        );
      } else if (event.type === 'open_url' && event.url) {
        const next = createNewTab(event.url, getTitleForUrl(event.url), settings.defaultPageZoom);
        setTabs((prev) => [...prev, next]);
        setActiveTabId(next.id);
      } else if (event.type === 'shield_blocked') {
        setShieldBlockedByTab((prev) => ({
          ...prev,
          [event.tabId]: event.count,
        }));
      }
    });
  }, [nativeDesktop, activeTab?.id, searchWebUrl, settings.defaultPageZoom]);

  const anyOverlayOpen =
    shareMenuOpen ||
    shieldMenuOpen ||
    profileMenuOpen ||
    shortcutModalOpen ||
    authModalOpen ||
    floatingWindowOpen ||
    mobileSidebarOpen ||
    splitView;

  useEffect(() => {
    if (!nativeDesktop) return;
    if (anyOverlayOpen || (isInternalUrl(activeTab.url) && !isSearchUrl(activeTab.url))) {
      nativeViewportHide();
    }
  }, [nativeDesktop, anyOverlayOpen, activeTab.url]);

  const showToast = useCallback((message: string) => {
    setToast(message);
    if (toastTimerRef.current) window.clearTimeout(toastTimerRef.current);
    toastTimerRef.current = window.setTimeout(() => setToast(null), 2200);
  }, []);

  const recordHistory = useCallback((url: string, title: string) => {
    setHistory((prev) =>
      [
        {
          id: `hist-${Date.now()}-${Math.random().toString(36).slice(2, 6)}`,
          title,
          url,
          visitedAt: Date.now(),
        },
        ...prev.filter((item, idx) => !(idx === 0 && item.url === url)),
      ].slice(0, 120)
    );
  }, []);

  const resolveUrl = useCallback(
    (rawInput: string) => {
      if (nativeDesktop && rawInput.trim() === '') {
        return getNativeSearchWebUrl();
      }
      const normalized = normalizeUrlInput(rawInput, settings.searchEngine);
      const upgraded =
        settings.httpsOnlyMode && normalized.startsWith('http://')
          ? normalized.replace(/^http:\/\//i, 'https://')
          : normalized;
      if (nativeDesktop && upgraded === 'fogser://home') {
        return getNativeSearchWebUrl();
      }
      if (nativeDesktop && isSearchUrl(upgraded)) {
        const q = getSearchQueryFromUrl(upgraded).trim();
        const base = getNativeSearchWebUrl();
        return q ? `${base}/?q=${encodeURIComponent(q)}` : base;
      }
      return nativeDesktop ? normalizeHostedSearchUrl(upgraded, searchWebUrl) : upgraded;
    },
    [nativeDesktop, searchWebUrl, settings.httpsOnlyMode, settings.searchEngine]
  );

  const navigateActive = useCallback(
    (rawInput: string) => {
      const nextUrl = resolveUrl(rawInput);
      const nextTitle = getTitleForUrl(nextUrl);

      setTabs((prev) =>
        prev.map((tab) => {
          if (tab.id !== activeTab.id) return tab;
          const nextHistory = [...tab.history.slice(0, tab.historyIndex + 1), nextUrl];
          return {
            ...tab,
            url: nextUrl,
            title: nextTitle,
            history: nextHistory,
            historyIndex: nextHistory.length - 1,
            isLoading: !isInternalUrl(nextUrl),
            reloadKey: tab.reloadKey + 1,
          };
        })
      );

      setAddressDraft(formatOmniboxDisplay(nextUrl, settings.showFullUrl, searchWebUrl));
      addressInputRef.current?.blur();
      setMobileSidebarOpen(false);
      if (nativeDesktop && activeTab?.id) {
        setNativeSyncedUrl((prev) => (prev?.tabId === activeTab.id ? null : prev));
        nativeResetTabBlocked(activeTab.id);
        setShieldBlockedByTab((prev) => ({ ...prev, [activeTab.id]: 0 }));
      }
      // Record History only when visiting external websites or performing a Fogser Search
      const isRealSearch =
        isSearchUrl(nextUrl) && getSearchQueryFromUrl(nextUrl).trim().length > 0;
      if (!isInternalUrl(nextUrl) || isRealSearch) {
        recordHistory(nextUrl, nextTitle);
      }
    },
    [activeTab?.id, nativeDesktop, recordHistory, resolveUrl, searchWebUrl, settings.showFullUrl]
  );

  const handleNewTab = useCallback(
    (url = defaultHomeUrl) => {
      const next = createNewTab(url, getTitleForUrl(url), settings.defaultPageZoom);
      setTabs((prev) => [...prev, next]);
      setActiveTabId(next.id);
      setMobileSidebarOpen(false);
    },
    [defaultHomeUrl, settings.defaultPageZoom]
  );

  const handleCloseTab = useCallback(
    (id: string) => {
      setTabs((prev) => {
        if (prev.length <= 1) {
          const reset = createNewTab(
            defaultHomeUrl,
            getTitleForUrl(defaultHomeUrl),
            settings.defaultPageZoom
          );
          setActiveTabId(reset.id);
          return [reset];
        }
        const idx = prev.findIndex((t) => t.id === id);
        const filtered = prev.filter((t) => t.id !== id);
        if (id === activeTab.id) {
          const nextActive = filtered[Math.max(0, idx - 1)] || filtered[0];
          setActiveTabId(nextActive.id);
        }
        return filtered;
      });
    },
    [activeTab?.id, defaultHomeUrl, settings.defaultPageZoom]
  );

  const handleBack = useCallback(() => {
    setNativeSyncedUrl((prev) => (prev?.tabId === activeTab?.id ? null : prev));
    setTabs((prev) =>
      prev.map((tab) => {
        if (tab.id !== activeTab.id || tab.historyIndex <= 0) return tab;
        const nextIndex = tab.historyIndex - 1;
        const nextUrl = tab.history[nextIndex];
        return {
          ...tab,
          url: nextUrl,
          title: getTitleForUrl(nextUrl),
          historyIndex: nextIndex,
        };
      })
    );
  }, [activeTab?.id]);

  const handleForward = useCallback(() => {
    setNativeSyncedUrl((prev) => (prev?.tabId === activeTab?.id ? null : prev));
    setTabs((prev) =>
      prev.map((tab) => {
        if (tab.id !== activeTab.id || tab.historyIndex >= tab.history.length - 1) return tab;
        const nextIndex = tab.historyIndex + 1;
        const nextUrl = tab.history[nextIndex];
        return {
          ...tab,
          url: nextUrl,
          title: getTitleForUrl(nextUrl),
          historyIndex: nextIndex,
        };
      })
    );
  }, [activeTab?.id]);

  const handleReload = useCallback(() => {
    const hosted = !isInternalUrl(activeTab.url) || (nativeDesktop && isSearchUrl(activeTab.url));
    if (nativeDesktop && hosted) {
      nativeViewportReload();
    }
    setTabs((prev) =>
      prev.map((tab) =>
        tab.id === activeTab.id
          ? { ...tab, reloadKey: tab.reloadKey + 1, isLoading: hosted }
          : tab
      )
    );
  }, [activeTab?.id, activeTab?.url, nativeDesktop]);

  const handleCycleZoom = useCallback(() => {
    const steps = [80, 90, 100, 110, 125];
    setTabs((prev) =>
      prev.map((tab) => {
        if (tab.id !== activeTab.id) return tab;
        const currentIdx = steps.indexOf(tab.zoom);
        const nextZoom = steps[(currentIdx + 1) % steps.length];
        return { ...tab, zoom: nextZoom };
      })
    );
  }, [activeTab?.id]);

  const isCurrentBookmarked = useMemo(
    () => bookmarks.some((b) => b.url === activeTab.url),
    [bookmarks, activeTab.url]
  );

  const handleToggleBookmark = useCallback(() => {
    if (isCurrentBookmarked) {
      setBookmarks((prev) => prev.filter((b) => b.url !== activeTab.url));
      showToast('Bookmark removed');
    } else {
      setBookmarks((prev) => [
        {
          id: `bm-${Date.now()}`,
          title: activeTab.title,
          url: activeTab.url,
          folder: 'Bookmarks Bar',
          createdAt: Date.now(),
        },
        ...prev,
      ]);
      showToast('Saved to Bookmarks Bar');
    }
  }, [activeTab.title, activeTab.url, isCurrentBookmarked, showToast]);

  const handleDownloadExport = useCallback(
    (
      fileName: string,
      content: string,
      mimeType: string,
      exportKey?: DownloadItem['exportKey']
    ) => {
      triggerFileDownload(fileName, content, mimeType);
      const kb = Math.max(1, Math.round(new Blob([content]).size / 1024));
      setDownloads((prev) => [
        {
          id: `dl-${Date.now()}`,
          fileName,
          source: 'fogser://source-export',
          size: `${kb} KB`,
          status: 'Completed',
          downloadedAt: Date.now(),
          exportKey,
        },
        ...prev,
      ]);
      if (settings.showDownloadsWhenFinished) {
        showToast(`Downloaded ${fileName}`);
      }
    },
    [settings.showDownloadsWhenFinished, showToast]
  );

  const handleExportBookmarks = useCallback(() => {
    handleDownloadExport(
      'fogser-bookmarks.json',
      JSON.stringify(bookmarks, null, 2),
      'application/json',
      'bookmarks-json'
    );
  }, [bookmarks, handleDownloadExport]);

  const handleCopyUrl = useCallback(async () => {
    try {
      await navigator.clipboard.writeText(activeTab.url);
      showToast('URL copied to clipboard');
    } catch {
      showToast(activeTab.url);
    }
    setShareMenuOpen(false);
  }, [activeTab.url, showToast]);

  const handleClearBrowsingData = useCallback(() => {
    setHistory([]);
    setDownloads([]);
    showToast('Browsing data cleared');
  }, [showToast]);

  const handleResetAll = useCallback(() => {
    const freshTab = createNewTab(defaultHomeUrl, getTitleForUrl(defaultHomeUrl), 100);
    setTabs([freshTab]);
    setActiveTabId(freshTab.id);
    setShortcuts(INITIAL_SHORTCUTS);
    setBookmarks(INITIAL_BOOKMARKS);
    setHistory(INITIAL_HISTORY);
    setDownloads(INITIAL_DOWNLOADS);
    setExtensions(INITIAL_EXTENSIONS);
    setSettings(INITIAL_SETTINGS);
    setSplitView(false);
    showToast('Browser defaults restored');
  }, [defaultHomeUrl, showToast]);

  // Global keyboard shortcuts
  useEffect(() => {
    const onKeyDown = (e: KeyboardEvent) => {
      const mod = e.metaKey || e.ctrlKey;
      if (!mod) return;

      if (e.key.toLowerCase() === 'l') {
        e.preventDefault();
        addressInputRef.current?.focus();
        addressInputRef.current?.select();
      } else if (e.key.toLowerCase() === 't') {
        e.preventDefault();
        handleNewTab();
      } else if (e.key.toLowerCase() === 'w') {
        e.preventDefault();
        handleCloseTab(activeTab.id);
      } else if (e.key === '\\') {
        e.preventDefault();
        setSplitView((v) => !v);
      }
    };
    window.addEventListener('keydown', onKeyDown);
    return () => window.removeEventListener('keydown', onKeyDown);
  }, [activeTab.id, handleCloseTab, handleNewTab]);

  const renderPageContent = (url: string, onNavigateOverride?: (nextUrl: string) => void) => {
    const isSecondary = Boolean(onNavigateOverride);
    const openFn = onNavigateOverride
      ? (nextUrl: string) => onNavigateOverride(resolveUrl(nextUrl))
      : navigateActive;

    const isRemoteOrSearch = isSearchUrl(url) || (!isInternalUrl(url) && /^https?:\/\//i.test(url));
    if (isRemoteOrSearch && (!onlineStatus.isOnline || onlineStatus.networkChanged)) {
      return (
        <OfflinePage
          errorCode={onlineStatus.errorCode}
          targetUrl={url}
          connectionType={onlineStatus.connectionType}
          locale={t.localeCode}
          onRetry={() => {
            onlineStatus.clearNetworkChanged();
            handleReload();
          }}
        />
      );
    }

    if (isSearchUrl(url)) {
      if (nativeDesktop) {
        const q = getSearchQueryFromUrl(url).trim();
        const base = getNativeSearchWebUrl();
        const hostedUrl = q ? `${base}/?q=${encodeURIComponent(q)}` : base;
        return (
          <WebFrameView
            url={hostedUrl}
            zoom={isSecondary ? 100 : activeTab.zoom}
            reloadKey={isSecondary ? 0 : activeTab.reloadKey}
            privacyShield={privacyShield}
            hiddenByOverlay={anyOverlayOpen || isSecondary}
            lastNativeUrl={
              !isSecondary && nativeSyncedUrl?.tabId === activeTab.id
                ? nativeSyncedUrl.url
                : null
            }
            onLoaded={() => {
              if (!isSecondary) {
                setTabs((prev) =>
                  prev.map((tab) => (tab.id === activeTab.id ? { ...tab, isLoading: false } : tab))
                );
              }
            }}
          />
        );
      }
      return (
        <FogserSearchView
          query={getSearchQueryFromUrl(url)}
          shortcuts={shortcuts}
          bookmarks={bookmarks}
          history={history}
          extensions={extensions}
          readerTint={readerTint}
          onSearch={openFn}
          onOpenUrl={openFn}
        />
      );
    }

    switch (url) {
      case 'fogser://newtab':
      case 'fogser://home':
        if (nativeDesktop && url === 'fogser://home') {
          return (
            <WebFrameView
              url={searchWebUrl}
              zoom={isSecondary ? 100 : activeTab.zoom}
              reloadKey={isSecondary ? 0 : activeTab.reloadKey}
              privacyShield={privacyShield}
              hiddenByOverlay={anyOverlayOpen || isSecondary}
              lastNativeUrl={
                !isSecondary && nativeSyncedUrl?.tabId === activeTab.id
                  ? nativeSyncedUrl.url
                  : null
              }
              onLoaded={() => {
                if (!isSecondary) {
                  setTabs((prev) =>
                    prev.map((tab) =>
                      tab.id === activeTab.id ? { ...tab, isLoading: false } : tab
                    )
                  );
                }
              }}
            />
          );
        }
        return (
          <NewTabView
            userName={authUser ? authUser.name : settings.userName}
            shortcuts={shortcuts}
            showKeyboardHint={settings.showKeyboardHint}
            focusMode={focusMode}
            readerTint={readerTint}
            language={settings.language}
            onSearch={openFn}
            onOpenShortcut={(target) => {
              if (!isSecondary && settings.openShortcutsInNewTab) {
                handleNewTab(target);
              } else {
                openFn(target);
              }
            }}
            onAddShortcutClick={() => setShortcutModalOpen(true)}
            onRemoveShortcut={(id) =>
              setShortcuts((prev) => prev.filter((item) => item.id !== id))
            }
          />
        );
      case 'fogser://bookmarks':
        return (
          <BookmarksView
            bookmarks={bookmarks}
            readerTint={readerTint}
            language={settings.language}
            onOpen={openFn}
            onAdd={(title, rawUrl, folder: BookmarkFolder) => {
              const normalized = resolveUrl(rawUrl);
              setBookmarks((prev) => [
                {
                  id: `bm-${Date.now()}`,
                  title,
                  url: normalized,
                  folder,
                  createdAt: Date.now(),
                },
                ...prev,
              ]);
              showToast('Bookmark added');
            }}
            onUpdate={(id, title, rawUrl, folder) => {
              const normalized = resolveUrl(rawUrl);
              setBookmarks((prev) =>
                prev.map((bm) =>
                  bm.id === id ? { ...bm, title, url: normalized, folder } : bm
                )
              );
              showToast('Bookmark updated');
            }}
            onImport={(items) => {
              const valid = items
                .filter((x) => x && typeof x.title === 'string' && typeof x.url === 'string')
                .map((x, idx) => ({
                  id: `bm-${Date.now()}-${idx}`,
                  title: x.title.trim(),
                  url: resolveUrl(x.url),
                  folder: (x.folder && ['Bookmarks Bar', 'Development', 'Design Inspiration', 'Other Bookmarks'].includes(x.folder)
                    ? x.folder
                    : 'Other Bookmarks') as BookmarkFolder,
                  createdAt: Date.now(),
                }));
              if (valid.length > 0) {
                setBookmarks((prev) => [...valid, ...prev]);
                showToast(`Imported ${valid.length} bookmarks`);
              }
            }}
            onExport={handleExportBookmarks}
            onRemove={(id) => setBookmarks((prev) => prev.filter((b) => b.id !== id))}
          />
        );
      case 'fogser://history':
        return (
          <HistoryView
            history={history}
            readerTint={readerTint}
            language={settings.language}
            onOpen={openFn}
            onRemove={(id) => setHistory((prev) => prev.filter((h) => h.id !== id))}
            onClearAll={() => {
              setHistory([]);
              showToast('Browsing history cleared');
            }}
          />
        );
      case 'fogser://downloads':
        return (
          <DownloadsView
            downloads={downloads}
            readerTint={readerTint}
            language={settings.language}
            onExportHtml={handleDownloadExport}
            onRemove={(id) => setDownloads((prev) => prev.filter((d) => d.id !== id))}
            onClearAll={() => {
              setDownloads([]);
              showToast('Downloads cleared');
            }}
          />
        );
      case 'fogser://extensions':
        return (
          <ExtensionsView
            extensions={extensions}
            developerMode={settings.developerMode}
            readerTint={readerTint}
            language={settings.language}
            onToggleDeveloperMode={(next) =>
              setSettings((prev) => ({ ...prev, developerMode: next }))
            }
            onToggle={(id) =>
              setExtensions((prev) =>
                prev.map((ext) => (ext.id === id ? { ...ext, enabled: !ext.enabled } : ext))
              )
            }
            onAdd={(ext) => {
              setExtensions((prev) => [
                {
                  ...ext,
                  id: `ext-${Date.now()}-${Math.random().toString(36).slice(2, 6)}`,
                  enabled: true,
                },
                ...prev,
              ]);
              showToast(`Added ${ext.name}`);
            }}
            onRemove={(id) => {
              setExtensions((prev) => prev.filter((e) => e.id !== id));
              showToast('Extension removed');
            }}
          />
        );
      case 'fogser://settings':
        return (
          <SettingsView
            settings={settings}
            authUser={authUser}
            readerTint={readerTint}
            totalBlocked={totalBlockedCount}
            onUpdate={(patch) => setSettings((prev) => ({ ...prev, ...patch }))}
            onOpenAuthModal={() => setAuthModalOpen(true)}
            onSignOut={() => {
              setAuthUser(null);
              showToast('Signed out');
            }}
            onClearBrowsingData={handleClearBrowsingData}
            onResetAll={() => {
              setAuthUser(null);
              handleResetAll();
            }}
            onNotify={showToast}
          />
        );
      case 'fogser://help':
        return (
          <HelpView
            readerTint={readerTint}
            onNavigate={openFn}
            onOpenAuthModal={() => setAuthModalOpen(true)}
          />
        );
      default:
        return (
          <WebFrameView
            url={url}
            zoom={isSecondary ? 100 : activeTab.zoom}
            reloadKey={isSecondary ? 0 : activeTab.reloadKey}
            privacyShield={privacyShield}
            hiddenByOverlay={nativeDesktop && (anyOverlayOpen || isSecondary)}
            lastNativeUrl={
              nativeDesktop && !isSecondary && nativeSyncedUrl?.tabId === activeTab.id
                ? nativeSyncedUrl.url
                : null
            }
            onLoaded={() => {
              if (!isSecondary) {
                setTabs((prev) =>
                  prev.map((tab) => (tab.id === activeTab.id ? { ...tab, isLoading: false } : tab))
                );
              }
            }}
          />
        );
    }
  };

  const navItems: Array<{ route: string; label: string; icon: React.ReactNode }> = [
    { route: nativeDesktop ? searchWebUrl : 'fogser://home', label: t.nav.home, icon: <Home className="w-4 h-4 shrink-0" strokeWidth={1.75} /> },
    { route: 'fogser://downloads', label: t.nav.downloads, icon: <Download className="w-4 h-4 shrink-0" strokeWidth={1.75} /> },
    { route: 'fogser://bookmarks', label: t.nav.bookmarks, icon: <Bookmark className="w-4 h-4 shrink-0" strokeWidth={1.75} /> },
    { route: 'fogser://history', label: t.nav.history, icon: <Clock className="w-4 h-4 shrink-0" strokeWidth={1.75} /> },
    { route: 'fogser://extensions', label: t.nav.extensions, icon: <Puzzle className="w-4 h-4 shrink-0" strokeWidth={1.75} /> },
  ];

  const handleOmniboxSubmit = (e: FormEvent) => {
    e.preventDefault();
    navigateActive(addressDraft);
  };

  const handleCloseWindow = () => {
    if (settings.clearDataOnExit) {
      setHistory([]);
      window.localStorage.removeItem(STORAGE_KEYS.history);
    }
    if (nativeDesktop) {
      nativeClose();
      return;
    }
    setWindowClosed(true);
  };

  const handleMinimizeWindow = () => {
    if (nativeDesktop) {
      nativeMinimize();
      return;
    }
    setWindowMinimized(true);
  };

  const handleMaximizeWindow = () => {
    if (nativeDesktop) {
      nativeToggleMaximize();
      return;
    }
    setSettings((prev) => ({ ...prev, windowFramed: !prev.windowFramed }));
  };

  const handleTitlebarMouseDown = (e: React.MouseEvent<HTMLElement>) => {
    if (!nativeDesktop || e.button !== 0) return;
    const target = e.target as HTMLElement | null;
    if (target?.closest('button, input, select, textarea, a, [role="button"], form')) {
      return;
    }
    nativeDragWindow();
  };

  const startResize = (direction: ResizeDirection) => (e: React.MouseEvent) => {
    if (!nativeDesktop || e.button !== 0 || windowMaximized) return;
    e.preventDefault();
    e.stopPropagation();
    nativeDragResize(direction);
  };

  if (!nativeDesktop && (windowClosed || windowMinimized)) {
    return (
      <div className="desktop-backdrop h-full w-full flex flex-col items-center justify-center p-6 text-center">
        <button
          type="button"
          onClick={() => {
            setWindowClosed(false);
            setWindowMinimized(false);
          }}
          className="px-6 py-4 rounded-[12px] bg-[var(--bg-elevated)] hover:bg-[var(--bg-surface-hover)] border border-[var(--border-hairline)] flex items-center gap-3 transition-colors cursor-pointer"
        >
          <FogserLogo className="w-6 h-6 text-[var(--text-primary)]" />
          <div className="text-left">
            <div className="text-[14px] font-semibold text-[var(--text-primary)]">
              {windowMinimized ? 'Restore Fogser' : 'Reopen Fogser'}
            </div>
            <div className="text-[12px] text-[var(--text-muted)]">
              {tabs.length} open {tabs.length === 1 ? 'tab' : 'tabs'} ready
            </div>
          </div>
        </button>
      </div>
    );
  }

  const fontScaleClass =
    settings.fontSize === 'small'
      ? 'text-[13px]'
      : settings.fontSize === 'large'
      ? 'text-[15px]'
      : settings.fontSize === 'xlarge'
      ? 'text-[16px]'
      : 'text-[14px]';

  const barHeightClass = settings.compactMode ? 'h-[42px]' : 'h-[52px]';
  const itemHeightClass = settings.compactMode ? 'h-8' : 'h-9';
  const omniboxHeightClass = settings.compactMode ? 'h-[30px]' : 'h-[34px]';

  const sidebarIsRight = settings.sidebarPosition === 'right';

  const useOuterFrame = !nativeDesktop && settings.windowFramed;

  return (
    <div
      className={`desktop-backdrop h-full w-full flex transition-all duration-150 ${fontScaleClass} ${
        useOuterFrame ? 'p-0 sm:p-4 lg:p-6' : 'p-0'
      }`}
    >
      {/* Frameless native window edge & corner resize handles */}
      {nativeDesktop && !windowMaximized && (
        <>
          <div onMouseDown={startResize('n')} className="fixed top-0 left-2 right-2 h-[4px] z-[999] cursor-n-resize" />
          <div onMouseDown={startResize('s')} className="fixed bottom-0 left-2 right-2 h-[4px] z-[999] cursor-s-resize" />
          <div onMouseDown={startResize('w')} className="fixed top-2 bottom-2 left-0 w-[4px] z-[999] cursor-w-resize" />
          <div onMouseDown={startResize('e')} className="fixed top-2 bottom-2 right-0 w-[4px] z-[999] cursor-e-resize" />
          <div onMouseDown={startResize('nw')} className="fixed top-0 left-0 w-[8px] h-[8px] z-[1000] cursor-nw-resize" />
          <div onMouseDown={startResize('ne')} className="fixed top-0 right-0 w-[8px] h-[8px] z-[1000] cursor-ne-resize" />
          <div onMouseDown={startResize('sw')} className="fixed bottom-0 left-0 w-[8px] h-[8px] z-[1000] cursor-sw-resize" />
          <div onMouseDown={startResize('se')} className="fixed bottom-0 right-0 w-[8px] h-[8px] z-[1000] cursor-se-resize" />
        </>
      )}
      <div
        className={`relative flex-1 flex min-w-0 min-h-0 bg-[var(--bg-window)] overflow-hidden ${
          sidebarIsRight ? 'flex-row-reverse' : 'flex-row'
        } ${
          useOuterFrame
            ? 'sm:rounded-[12px] sm:border sm:border-[var(--border-hairline)] sm:shadow-[var(--window-shadow)]'
            : ''
        }`}
      >
        {mobileSidebarOpen && (
          <div
            className="fixed inset-0 z-30 bg-black/55 md:hidden"
            onClick={() => setMobileSidebarOpen(false)}
          />
        )}

        {/* Vertical Sidebar */}
        <aside
          className={`fixed md:static inset-y-0 ${
            sidebarIsRight
              ? 'right-0 border-l border-[var(--border-hairline)]'
              : 'left-0 border-r border-[var(--border-hairline)]'
          } z-40 w-[220px] shrink-0 bg-[var(--bg-sidebar)] flex flex-col transition-transform duration-150 md:translate-x-0 ${
            mobileSidebarOpen
              ? 'translate-x-0'
              : sidebarIsRight
              ? 'translate-x-full'
              : '-translate-x-full'
          }`}
        >
          <div
            onMouseDown={handleTitlebarMouseDown}
            onDoubleClick={(e) => {
              const target = e.target as HTMLElement | null;
              if (target?.closest('button, input, select, textarea, a')) return;
              handleMaximizeWindow();
            }}
            className={`${barHeightClass} px-4 flex items-center justify-between border-b border-[var(--border-hairline)] shrink-0 select-none`}
          >
            <button
              type="button"
              onClick={() => navigateActive(defaultHomeUrl)}
              className="flex items-center gap-2.5 text-[var(--text-primary)] hover:text-[var(--text-primary)] transition-colors cursor-pointer"
            >
              <FogserLogo className="w-[21px] h-[21px]" />
              <span className="text-[15px] font-semibold tracking-[-0.01em] whitespace-nowrap">
                Fogser
              </span>
            </button>
            <button
              type="button"
              onClick={() => setMobileSidebarOpen(false)}
              aria-label="Close sidebar"
              className="md:hidden w-7 h-7 rounded-md text-[var(--text-muted)] hover:text-[var(--text-primary)] flex items-center justify-center"
            >
              <X className="w-4 h-4" />
            </button>
          </div>

          <div className="flex-1 overflow-y-auto fogser-scroll px-2.5 py-3 flex flex-col gap-3">
            <div className="space-y-0.5">
              {tabs.map((tab) => {
                const isActive = tab.id === activeTab.id;
                return (
                  <div
                    key={tab.id}
                    onClick={() => {
                      setActiveTabId(tab.id);
                      setMobileSidebarOpen(false);
                    }}
                    role="button"
                    tabIndex={0}
                    onKeyDown={(e) => {
                      if (e.key === 'Enter' || e.key === ' ') {
                        e.preventDefault();
                        setActiveTabId(tab.id);
                        setMobileSidebarOpen(false);
                      }
                    }}
                    className={`group ${itemHeightClass} px-2.5 rounded-[7px] flex items-center justify-between gap-2 text-[13px] font-medium transition-colors cursor-pointer ${
                      isActive
                        ? 'bg-[var(--bg-active-tab)] text-[var(--text-primary)]'
                        : 'text-[var(--text-muted)] hover:bg-[var(--bg-hover)] hover:text-[var(--text-secondary)]'
                    }`}
                  >
                    <div className="flex items-center gap-2.5 min-w-0">
                      <LayoutGrid className="w-4 h-4 shrink-0 opacity-85" strokeWidth={1.7} />
                      <span className="truncate">{tab.title}</span>
                    </div>
                    <button
                      type="button"
                      onClick={(e) => {
                        e.stopPropagation();
                        handleCloseTab(tab.id);
                      }}
                      aria-label={`Close ${tab.title}`}
                      className={`w-5 h-5 rounded flex items-center justify-center text-[var(--text-muted)] hover:text-[var(--text-primary)] hover:bg-[var(--bg-hover)] transition-opacity shrink-0 cursor-pointer ${
                        settings.tabCloseBehavior === 'always'
                          ? 'opacity-100'
                          : settings.tabCloseBehavior === 'hover'
                          ? 'opacity-0 group-hover:opacity-100'
                          : isActive
                          ? 'opacity-100'
                          : 'opacity-0 group-hover:opacity-100'
                      }`}
                    >
                      <X className="w-3.5 h-3.5" />
                    </button>
                  </div>
                );
              })}
            </div>

            <nav className="space-y-0.5" aria-label="Browser navigation">
              {navItems.map((item) => {
                const isActiveRoute =
                  activeTab.url === item.route ||
                  (nativeDesktop &&
                    item.route === searchWebUrl &&
                    isBlankSearchHomeUrl(activeTab.url, searchWebUrl));
                return (
                  <button
                    key={item.route}
                    type="button"
                    onClick={() => navigateActive(item.route)}
                    className={`w-full ${itemHeightClass} px-2.5 rounded-[7px] flex items-center gap-2.5 text-[13px] font-medium transition-colors cursor-pointer whitespace-nowrap ${
                      isActiveRoute
                        ? 'text-[var(--text-primary)] bg-[var(--bg-chip)]'
                        : 'text-[var(--text-muted)] hover:bg-[var(--bg-hover)] hover:text-[var(--text-secondary)]'
                    }`}
                  >
                    {item.icon}
                    <span>{item.label}</span>
                  </button>
                );
              })}
              <button
                type="button"
                onClick={() => handleNewTab()}
                className={`w-full ${itemHeightClass} px-2.5 rounded-[7px] flex items-center gap-2.5 text-[13px] font-medium text-[var(--text-muted)] hover:bg-[var(--bg-hover)] hover:text-[var(--text-secondary)] transition-colors cursor-pointer whitespace-nowrap`}
              >
                <Plus className="w-4 h-4 shrink-0" strokeWidth={1.75} />
                <span>{t.nav.newTab}</span>
              </button>
            </nav>
          </div>

          <div className="px-2.5 py-3 border-t border-[var(--border-hairline)] space-y-0.5 shrink-0">
            <button
              type="button"
              onClick={() => navigateActive('fogser://settings')}
              className={`w-full ${itemHeightClass} px-2.5 rounded-[7px] flex items-center gap-2.5 text-[13px] font-medium transition-colors cursor-pointer whitespace-nowrap ${
                activeTab.url === 'fogser://settings'
                  ? 'text-[var(--text-primary)] bg-[var(--bg-chip)]'
                  : 'text-[var(--text-muted)] hover:bg-[var(--bg-hover)] hover:text-[var(--text-secondary)]'
              }`}
            >
              <Settings className="w-4 h-4 shrink-0" strokeWidth={1.75} />
              <span>{t.nav.settings}</span>
            </button>
            <button
              type="button"
              onClick={() => navigateActive('fogser://help')}
              className={`w-full ${itemHeightClass} px-2.5 rounded-[7px] flex items-center gap-2.5 text-[13px] font-medium transition-colors cursor-pointer whitespace-nowrap ${
                activeTab.url === 'fogser://help'
                  ? 'text-[var(--text-primary)] bg-[var(--bg-chip)]'
                  : 'text-[var(--text-muted)] hover:bg-[var(--bg-hover)] hover:text-[var(--text-secondary)]'
              }`}
            >
              <HelpCircle className="w-4 h-4 shrink-0" strokeWidth={1.75} />
              <span>{t.nav.help}</span>
            </button>
          </div>
        </aside>

        {/* Main Browser Column */}
        <div className="flex-1 flex flex-col min-w-0 min-h-0">
          {/* Top Address Bar & Window Toolbar */}
          <header
            onMouseDown={handleTitlebarMouseDown}
            onDoubleClick={(e) => {
              const target = e.target as HTMLElement | null;
              if (target?.closest('button, input, select, textarea, a, form')) return;
              handleMaximizeWindow();
            }}
            className={`${barHeightClass} px-2.5 sm:px-3.5 bg-[var(--bg-toolbar)] border-b border-[var(--border-hairline)] flex items-center gap-2 shrink-0 select-none`}
          >
            <button
              type="button"
              onClick={() => setMobileSidebarOpen(true)}
              aria-label="Open sidebar"
              className="md:hidden w-8 h-8 rounded-md text-[var(--text-muted)] hover:text-[var(--text-primary)] hover:bg-[var(--bg-hover)] flex items-center justify-center shrink-0"
            >
              <Menu className="w-4 h-4" />
            </button>

            <div className="hidden sm:flex items-center gap-0.5 shrink-0">
              <button
                type="button"
                onClick={handleBack}
                disabled={activeTab.historyIndex <= 0}
                aria-label="Back"
                className="w-7 h-7 rounded-md text-[var(--text-secondary)] hover:text-[var(--text-primary)] hover:bg-[var(--bg-hover)] disabled:opacity-30 disabled:hover:bg-transparent flex items-center justify-center transition-colors cursor-pointer disabled:cursor-default"
              >
                <ArrowLeft className="w-[15px] h-[15px]" strokeWidth={1.75} />
              </button>
              <button
                type="button"
                onClick={handleForward}
                disabled={activeTab.historyIndex >= activeTab.history.length - 1}
                aria-label="Forward"
                className="w-7 h-7 rounded-md text-[var(--text-secondary)] hover:text-[var(--text-primary)] hover:bg-[var(--bg-hover)] disabled:opacity-30 disabled:hover:bg-transparent flex items-center justify-center transition-colors cursor-pointer disabled:cursor-default"
              >
                <ArrowRight className="w-[15px] h-[15px]" strokeWidth={1.75} />
              </button>
              <button
                type="button"
                onClick={handleReload}
                aria-label="Reload"
                className="w-7 h-7 rounded-md text-[var(--text-secondary)] hover:text-[var(--text-primary)] hover:bg-[var(--bg-hover)] flex items-center justify-center transition-colors cursor-pointer"
              >
                <RotateCw className="w-[14px] h-[14px]" strokeWidth={1.75} />
              </button>
              {settings.showHomeButton && (
                <button
                  type="button"
                  onClick={() => navigateActive(defaultHomeUrl)}
                  aria-label="Home"
                  className="w-7 h-7 rounded-md text-[var(--text-secondary)] hover:text-[var(--text-primary)] hover:bg-[var(--bg-hover)] flex items-center justify-center transition-colors cursor-pointer"
                >
                  <Home className="w-[15px] h-[15px]" strokeWidth={1.75} />
                </button>
              )}
            </div>

            <form
              onSubmit={handleOmniboxSubmit}
              className={`flex-1 min-w-0 ${omniboxHeightClass} px-2.5 rounded-[8px] bg-[var(--bg-input)] border flex items-center gap-2 transition-colors ${
                addressFocused ? 'border-[var(--accent)]' : 'border-[var(--border-hairline)]'
              }`}
            >
              {isBlankSearchHomeUrl(activeTab.url, searchWebUrl) ? (
                <Search className="w-3.5 h-3.5 text-[var(--text-muted)] shrink-0" strokeWidth={1.75} />
              ) : (
                <Lock className="w-3.5 h-3.5 text-[var(--text-muted)] shrink-0" strokeWidth={1.75} />
              )}
              <input
                ref={addressInputRef}
                type="text"
                value={addressDraft}
                placeholder={
                  isBlankSearchHomeUrl(activeTab.url, searchWebUrl)
                    ? t.toolbar.searchPlaceholder
                    : undefined
                }
                onFocus={() => {
                  setAddressFocused(true);
                  setAddressDraft(
                    isBlankSearchHomeUrl(activeTab.url, searchWebUrl) ? '' : activeTab.url
                  );
                }}
                onBlur={() => {
                  setAddressFocused(false);
                  setAddressDraft(
                    formatOmniboxDisplay(activeTab.url, settings.showFullUrl, searchWebUrl)
                  );
                }}
                onChange={(e) => setAddressDraft(e.target.value)}
                aria-label="Address bar"
                spellCheck={settings.checkSpelling}
                autoComplete="off"
                className="flex-1 min-w-0 bg-transparent border-0 outline-none text-[13px] text-[var(--text-secondary)] placeholder:text-[var(--text-muted)]"
              />
              <button
                type="button"
                onClick={handleCycleZoom}
                title="Cycle page zoom"
                className="hidden sm:inline-flex items-center px-1.5 py-0.5 rounded bg-[var(--bg-chip)] hover:bg-[var(--bg-hover)] text-[10px] font-medium text-[var(--text-secondary)] tabular-nums transition-colors shrink-0 cursor-pointer"
              >
                {activeTab.zoom}%
              </button>
              <button
                type="button"
                onClick={handleToggleBookmark}
                aria-label={isCurrentBookmarked ? t.toolbar.removeBookmark : t.toolbar.bookmarkPage}
                className="w-6 h-6 rounded text-[var(--text-muted)] hover:text-[var(--text-primary)] flex items-center justify-center shrink-0 cursor-pointer"
              >
                <Star
                  className={`w-3.5 h-3.5 ${isCurrentBookmarked ? 'fill-[var(--accent)] text-[var(--accent)]' : ''}`}
                  strokeWidth={1.75}
                />
              </button>
              <button
                type="submit"
                aria-label="Go or search"
                className="w-6 h-6 rounded text-[var(--text-muted)] hover:text-[var(--text-primary)] flex items-center justify-center shrink-0 cursor-pointer"
              >
                <Search className="w-3.5 h-3.5" strokeWidth={1.75} />
              </button>
            </form>

            {/* Fogser Shield Icon + Blocked Count Badge & Quick Popover */}
            <div className="relative shrink-0" ref={shieldRef}>
              <button
                type="button"
                onClick={() => setShieldMenuOpen((v) => !v)}
                aria-label={t.shield.title}
                title={`${t.shield.title} (${settings.shieldEnabled ? t.shield.statusActive : t.shield.statusPaused})`}
                className={`relative h-[30px] px-2 rounded-[7px] border flex items-center gap-1.5 transition-colors cursor-pointer ${
                  settings.shieldEnabled
                    ? 'bg-emerald-500/10 border-emerald-500/30 text-emerald-500 hover:bg-emerald-500/15'
                    : 'bg-transparent border-[var(--border-hairline)] text-[var(--text-muted)] hover:bg-[var(--bg-hover)] hover:text-[var(--text-primary)]'
                }`}
              >
                {settings.shieldEnabled ? (
                  <Shield className="w-[15px] h-[15px]" strokeWidth={1.85} />
                ) : (
                  <ShieldOff className="w-[15px] h-[15px]" strokeWidth={1.85} />
                )}
                {settings.shieldEnabled && activeTabBlockedCount > 0 && (
                  <span className="text-[11px] font-semibold tabular-nums leading-none">
                    {activeTabBlockedCount > 99 ? '99+' : activeTabBlockedCount}
                  </span>
                )}
              </button>

              {shieldMenuOpen && (
                <div className="absolute right-0 mt-1.5 w-[268px] rounded-[12px] bg-[var(--bg-elevated)] border border-[var(--border-strong)] p-3.5 shadow-2xl z-50 space-y-3">
                  <div className="flex items-start justify-between gap-3">
                    <div className="min-w-0">
                      <div className="text-[13.5px] font-semibold text-[var(--text-primary)] flex items-center gap-1.5">
                        {settings.shieldEnabled ? (
                          <Shield className="w-4 h-4 text-emerald-500 shrink-0" />
                        ) : (
                          <ShieldOff className="w-4 h-4 text-[var(--text-muted)] shrink-0" />
                        )}
                        <span className="truncate">{t.shield.title}</span>
                      </div>
                      <div className="text-[11.5px] text-[var(--text-muted)] mt-0.5">
                        {settings.shieldEnabled ? t.shield.subtitleOn : t.shield.subtitleOff}
                      </div>
                    </div>
                    <button
                      type="button"
                      role="switch"
                      aria-checked={settings.shieldEnabled}
                      aria-label={t.shield.masterLabel}
                      onClick={() => {
                        const next = !settings.shieldEnabled;
                        setSettings((prev) => ({ ...prev, shieldEnabled: next }));
                        showToast(next ? t.toast.shieldOn : t.toast.shieldOff);
                      }}
                      className={`relative w-10 h-[22px] rounded-full shrink-0 transition-colors cursor-pointer ${
                        settings.shieldEnabled ? 'bg-emerald-500' : 'bg-[var(--toggle-off)]'
                      }`}
                    >
                      <span
                        className={`absolute top-[3px] left-[3px] w-4 h-4 rounded-full bg-white shadow-sm transition-transform ${
                          settings.shieldEnabled ? 'translate-x-[18px]' : 'translate-x-0'
                        }`}
                      />
                    </button>
                  </div>

                  <div className="rounded-[8px] bg-[var(--bg-surface)] border border-[var(--border-hairline)] px-3 py-2 flex items-center justify-between">
                    <span className="text-[12px] text-[var(--text-secondary)]">
                      {t.shield.blockedOnTab}
                    </span>
                    <span className="text-[14px] font-semibold text-[var(--text-primary)] tabular-nums">
                      {activeTabBlockedCount}
                    </span>
                  </div>

                  <div className={`space-y-1.5 ${settings.shieldEnabled ? '' : 'opacity-50'}`}>
                    {(
                      [
                        ['shieldBlockAds', t.shield.adsLabel],
                        ['shieldBlockYoutubeAds', t.shield.youtubeLabel],
                        ['shieldBlockCookies', t.shield.cookiesLabel],
                      ] as const
                    ).map(([key, label]) => (
                      <div
                        key={key}
                        className="flex items-center justify-between py-1 px-1 text-[12px] text-[var(--text-secondary)]"
                      >
                        <span>{label}</span>
                        <button
                          type="button"
                          role="switch"
                          aria-checked={settings[key]}
                          aria-label={label}
                          onClick={() =>
                            setSettings((prev) => ({ ...prev, [key]: !prev[key] }))
                          }
                          className={`relative w-8 h-[18px] rounded-full shrink-0 transition-colors cursor-pointer ${
                            settings[key] ? 'bg-[var(--toggle-on)]' : 'bg-[var(--toggle-off)]'
                          }`}
                        >
                          <span
                            className={`absolute top-[2px] left-[2px] w-3.5 h-3.5 rounded-full bg-white transition-transform ${
                              settings[key] ? 'translate-x-[14px]' : 'translate-x-0'
                            }`}
                          />
                        </button>
                      </div>
                    ))}
                  </div>

                  <button
                    type="button"
                    onClick={() => {
                      setShieldMenuOpen(false);
                      navigateActive('fogser://settings');
                    }}
                    className="w-full h-8 rounded-[7px] bg-[var(--bg-control)] hover:bg-[var(--bg-control-hover)] border border-[var(--border-hairline)] text-[12px] font-medium text-[var(--text-secondary)] hover:text-[var(--text-primary)] transition-colors cursor-pointer"
                  >
                    {t.shield.openSettings}
                  </button>
                </div>
              )}
            </div>

            <div className="hidden lg:flex items-center gap-1.5 shrink-0">
              <div className="relative" ref={shareRef}>
                <button
                  type="button"
                  onClick={() => setShareMenuOpen((v) => !v)}
                  className="h-[30px] px-2.5 rounded-[7px] bg-transparent hover:bg-[var(--bg-hover)] border border-[var(--border-hairline)] text-[12px] font-medium text-[var(--text-secondary)] inline-flex items-center gap-1.5 transition-colors whitespace-nowrap cursor-pointer"
                >
                  <Share className="w-3.5 h-3.5" strokeWidth={1.75} />
                  <span>{t.toolbar.share}</span>
                </button>
                {shareMenuOpen && (
                  <div className="absolute right-0 mt-1.5 w-56 rounded-[10px] bg-[var(--bg-elevated)] border border-[var(--border-strong)] p-1.5 shadow-2xl z-50">
                    <button
                      type="button"
                      onClick={handleCopyUrl}
                      className="w-full px-3 py-2 rounded-md text-left text-[12px] font-medium text-[var(--text-secondary)] hover:bg-[var(--bg-hover)] flex items-center gap-2.5 cursor-pointer"
                    >
                      <Copy className="w-3.5 h-3.5 text-[var(--text-muted)]" />
                      <span>{t.toolbar.copyUrl}</span>
                    </button>
                    <button
                      type="button"
                      onClick={() => {
                        setShareMenuOpen(false);
                        handleNewTab(activeTab.url);
                      }}
                      className="w-full px-3 py-2 rounded-md text-left text-[12px] font-medium text-[var(--text-secondary)] hover:bg-[var(--bg-hover)] flex items-center gap-2.5 cursor-pointer"
                    >
                      <Plus className="w-3.5 h-3.5 text-[var(--text-muted)]" />
                      <span>{t.toolbar.openInNewTab}</span>
                    </button>
                    <button
                      type="button"
                      onClick={() => {
                        setShareMenuOpen(false);
                        handleToggleBookmark();
                      }}
                      className="w-full px-3 py-2 rounded-md text-left text-[12px] font-medium text-[var(--text-secondary)] hover:bg-[var(--bg-hover)] flex items-center gap-2.5 cursor-pointer"
                    >
                      <Star className="w-3.5 h-3.5 text-[var(--text-muted)]" />
                      <span>{isCurrentBookmarked ? t.toolbar.removeBookmark : t.toolbar.bookmarkPage}</span>
                    </button>
                  </div>
                )}
              </div>

              <button
                type="button"
                onClick={() => setSplitView((v) => !v)}
                className={`h-[30px] px-2.5 rounded-[7px] border text-[12px] font-medium inline-flex items-center gap-1.5 transition-colors whitespace-nowrap cursor-pointer ${
                  splitView
                    ? 'bg-[var(--bg-active-tab)] border-[var(--border-strong)] text-[var(--text-primary)]'
                    : 'bg-transparent hover:bg-[var(--bg-hover)] border-[var(--border-hairline)] text-[var(--text-secondary)]'
                }`}
              >
                <Columns2 className="w-3.5 h-3.5" strokeWidth={1.75} />
                <span>{t.toolbar.splitView}</span>
              </button>

              <button
                type="button"
                onClick={() => {
                  if (nativeDesktop) {
                    nativeNewWindow(activeTab.url);
                    return;
                  }
                  setFloatingUrl(activeTab.url);
                  setFloatingWindowOpen(true);
                }}
                className="h-[30px] px-2.5 rounded-[7px] bg-transparent hover:bg-[var(--bg-hover)] border border-[var(--border-hairline)] text-[12px] font-medium text-[var(--text-secondary)] transition-colors whitespace-nowrap cursor-pointer"
              >
                {t.toolbar.newWindow}
              </button>
            </div>

            <div className="flex items-center gap-1 shrink-0 pl-1">
              {settings.showToolbarExtensions && (
                <button
                  type="button"
                  onClick={() => navigateActive('fogser://extensions')}
                  aria-label="Extensions"
                  className="hidden sm:flex w-7 h-7 rounded-md text-[var(--text-muted)] hover:text-[var(--text-primary)] hover:bg-[var(--bg-hover)] items-center justify-center transition-colors cursor-pointer"
                >
                  <Puzzle className="w-[15px] h-[15px]" strokeWidth={1.75} />
                </button>
              )}
              {settings.showToolbarDownloads && (
                <button
                  type="button"
                  onClick={() => navigateActive('fogser://downloads')}
                  aria-label="Downloads"
                  className="hidden sm:flex w-7 h-7 rounded-md text-[var(--text-muted)] hover:text-[var(--text-primary)] hover:bg-[var(--bg-hover)] items-center justify-center transition-colors cursor-pointer"
                >
                  <Download className="w-[15px] h-[15px]" strokeWidth={1.75} />
                </button>
              )}

              <div className="relative" ref={profileRef}>
                <button
                  type="button"
                  onClick={() => setProfileMenuOpen((v) => !v)}
                  aria-label="Profile menu"
                  className="w-7 h-7 rounded-full overflow-hidden border border-[var(--border-strong)] bg-[var(--bg-active-tab)] flex items-center justify-center text-[11px] font-semibold text-[var(--text-primary)] ml-0.5 cursor-pointer"
                >
                  {!avatarFailed ? (
                    <img
                      src={USER_AVATAR_PATH}
                      alt={`${settings.userName} profile`}
                      referrerPolicy="no-referrer"
                      onError={() => setAvatarFailed(true)}
                      className="w-full h-full object-cover"
                    />
                  ) : (
                    <span>{(settings.userName || 'A').charAt(0).toUpperCase()}</span>
                  )}
                </button>
                {profileMenuOpen && (
                  <div className="absolute right-0 mt-1.5 w-60 rounded-[10px] bg-[var(--bg-elevated)] border border-[var(--border-strong)] p-1.5 shadow-2xl z-50">
                    <div className="px-3 py-2 border-b border-[var(--border-hairline)] mb-1">
                      <div className="text-[13px] font-semibold text-[var(--text-primary)] truncate">
                        {authUser ? authUser.name : settings.userName || 'Alex'}
                      </div>
                      <div className="text-[11px] text-[var(--text-muted)] truncate">
                        {authUser
                          ? `${
                              authUser.provider === 'google'
                                ? 'Google'
                                : authUser.provider === 'github'
                                ? 'GitHub'
                                : 'Email'
                            } · ${authUser.email}`
                          : t.toolbar.notSignedIn}
                      </div>
                    </div>
                    {authUser ? (
                      <button
                        type="button"
                        onClick={() => {
                          setProfileMenuOpen(false);
                          setAuthUser(null);
                          showToast('Signed out');
                        }}
                        className="w-full px-3 py-2 rounded-md text-left text-[12px] text-[var(--text-secondary)] hover:bg-[var(--bg-hover)] cursor-pointer"
                      >
                        {t.toolbar.signOut}
                      </button>
                    ) : (
                      <button
                        type="button"
                        onClick={() => {
                          setProfileMenuOpen(false);
                          setAuthModalOpen(true);
                        }}
                        className="w-full px-3 py-2 rounded-md text-left text-[12px] font-medium text-[var(--text-primary)] hover:bg-[var(--bg-hover)] cursor-pointer"
                      >
                        {t.toolbar.signInProviders}
                      </button>
                    )}
                    <button
                      type="button"
                      onClick={() => {
                        setProfileMenuOpen(false);
                        navigateActive('fogser://settings');
                      }}
                      className="w-full px-3 py-2 rounded-md text-left text-[12px] text-[var(--text-secondary)] hover:bg-[var(--bg-hover)] cursor-pointer"
                    >
                      {t.toolbar.profileAndSettings}
                    </button>
                  </div>
                )}
              </div>

              <div className={`${nativeDesktop ? 'flex' : 'hidden md:flex'} items-center gap-0.5 pl-2 ml-1 border-l border-[var(--border-hairline)]`}>
                <button
                  type="button"
                  onClick={handleMinimizeWindow}
                  aria-label="Minimize window"
                  className="w-7 h-7 rounded-md text-[var(--text-muted)] hover:text-[var(--text-primary)] hover:bg-[var(--bg-hover)] flex items-center justify-center transition-colors cursor-pointer"
                >
                  <Minus className="w-3.5 h-3.5" strokeWidth={1.75} />
                </button>
                <button
                  type="button"
                  onClick={handleMaximizeWindow}
                  aria-label={windowMaximized ? 'Restore window' : 'Maximize window'}
                  className="w-7 h-7 rounded-md text-[var(--text-muted)] hover:text-[var(--text-primary)] hover:bg-[var(--bg-hover)] flex items-center justify-center transition-colors cursor-pointer"
                >
                  <Square className="w-3 h-3" strokeWidth={1.75} />
                </button>
                <button
                  type="button"
                  onClick={handleCloseWindow}
                  aria-label="Close window"
                  className="w-7 h-7 rounded-md text-[var(--text-muted)] hover:text-white hover:bg-[#e11d48] flex items-center justify-center transition-colors cursor-pointer"
                >
                  <X className="w-3.5 h-3.5" strokeWidth={1.75} />
                </button>
              </div>
            </div>
          </header>

          {/* Optional Bookmarks Bar controlled by Settings -> Appearance */}
          {settings.showBookmarksBar && (
            <div className="h-8 px-3.5 bg-[var(--bg-toolbar)] border-b border-[var(--border-hairline)] flex items-center gap-2 overflow-x-auto fogser-scroll shrink-0">
              {bookmarksBarItems.length === 0 ? (
                <button
                  type="button"
                  onClick={() => navigateActive('fogser://bookmarks')}
                  className="text-[11.5px] text-[var(--text-muted)] hover:text-[var(--text-secondary)] transition-colors whitespace-nowrap cursor-pointer"
                >
                  Bookmarks Bar is empty · Click to add bookmarks
                </button>
              ) : (
                bookmarksBarItems.map((bm) => (
                  <button
                    key={bm.id}
                    type="button"
                    onClick={() => navigateActive(bm.url)}
                    className="px-2 py-0.5 rounded hover:bg-[var(--bg-hover)] text-[11.5px] text-[var(--text-secondary)] hover:text-[var(--text-primary)] whitespace-nowrap shrink-0 transition-colors cursor-pointer"
                  >
                    {bm.title}
                  </button>
                ))
              )}
            </div>
          )}

          {/* Main Viewport */}
          <main className="flex-1 flex min-w-0 min-h-0 bg-[var(--bg-viewport)] overflow-hidden">
            <div className="flex-1 flex flex-col min-w-0 min-h-0">
              {renderPageContent(activeTab.url)}
            </div>

            {splitView && (
              <div className="hidden md:flex flex-1 flex-col min-w-0 min-h-0 border-l border-[var(--border-hairline)]">
                <div className="h-9 px-3 bg-[var(--bg-toolbar)] border-b border-[var(--border-hairline)] flex items-center justify-between gap-2 shrink-0">
                  <select
                    value={secondaryUrl}
                    onChange={(e) => setSecondaryUrl(e.target.value)}
                    aria-label="Split pane view"
                    className="bg-transparent text-[12px] text-[var(--text-secondary)] outline-none cursor-pointer"
                  >
                    <option value="fogser://search" className="bg-[var(--bg-elevated)] text-[var(--text-primary)]">Fogser Search</option>
                    <option value="fogser://bookmarks" className="bg-[var(--bg-elevated)] text-[var(--text-primary)]">Bookmarks</option>
                    <option value="fogser://history" className="bg-[var(--bg-elevated)] text-[var(--text-primary)]">History</option>
                    <option value="fogser://downloads" className="bg-[var(--bg-elevated)] text-[var(--text-primary)]">Downloads</option>
                    <option value="fogser://newtab" className="bg-[var(--bg-elevated)] text-[var(--text-primary)]">New Tab</option>
                    <option value="fogser://extensions" className="bg-[var(--bg-elevated)] text-[var(--text-primary)]">Extensions</option>
                    <option value="fogser://settings" className="bg-[var(--bg-elevated)] text-[var(--text-primary)]">Settings</option>
                    <option value="fogser://help" className="bg-[var(--bg-elevated)] text-[var(--text-primary)]">Help</option>
                  </select>
                  <button
                    type="button"
                    onClick={() => setSplitView(false)}
                    aria-label="Close split view"
                    className="w-6 h-6 rounded text-[var(--text-muted)] hover:text-[var(--text-primary)] hover:bg-[var(--bg-hover)] flex items-center justify-center cursor-pointer"
                  >
                    <X className="w-3.5 h-3.5" />
                  </button>
                </div>
                <div className="flex-1 flex flex-col min-w-0 min-h-0">
                  {renderPageContent(secondaryUrl, setSecondaryUrl)}
                </div>
              </div>
            )}

            {quickNotesEnabled && (
              <aside className="hidden lg:flex w-64 shrink-0 border-l border-[var(--border-hairline)] bg-[var(--bg-sidebar)] flex-col">
                <div className="h-9 px-3 border-b border-[var(--border-hairline)] flex items-center justify-between text-[12px] font-medium text-[var(--text-secondary)]">
                  <span>Quick Notes</span>
                  <button
                    type="button"
                    onClick={() =>
                      setExtensions((prev) =>
                        prev.map((ext) =>
                          ext.builtInKey === 'quick-notes' ? { ...ext, enabled: false } : ext
                        )
                      )
                    }
                    aria-label="Close notes"
                    className="text-[var(--text-muted)] hover:text-[var(--text-primary)] cursor-pointer"
                  >
                    <X className="w-3.5 h-3.5" />
                  </button>
                </div>
                <textarea
                  value={quickNotes}
                  onChange={(e) => setQuickNotes(e.target.value)}
                  placeholder="Jot down links or notes..."
                  className="flex-1 p-3 bg-transparent text-[13px] leading-relaxed text-[var(--text-secondary)] placeholder:text-[var(--text-muted)] outline-none resize-none fogser-scroll"
                />
              </aside>
            )}
          </main>
        </div>

        {!nativeDesktop && (
          <div className="fixed bottom-4 right-4 z-40">
            <PWAInstallButton compact locale={t.localeCode} />
          </div>
        )}

        {toast && (
          <div className="fixed bottom-6 left-1/2 -translate-x-1/2 z-50 px-4 py-2 rounded-lg bg-[var(--bg-control)] border border-[var(--border-hairline)] text-[12px] font-medium text-[var(--text-primary)] shadow-xl pointer-events-none">
            {toast}
          </div>
        )}
      </div>

      <AddShortcutModal
        open={shortcutModalOpen}
        onClose={() => setShortcutModalOpen(false)}
        onSave={(name, rawUrl) => {
          const normalized = resolveUrl(rawUrl);
          setShortcuts((prev) => [
            ...prev,
            { id: `sc-${Date.now()}`, name, url: normalized, createdAt: Date.now() },
          ]);
          showToast(`Added shortcut "${name}"`);
        }}
      />

      <AuthModal
        open={authModalOpen}
        onClose={() => setAuthModalOpen(false)}
        onSignIn={(user) => {
          setAuthUser(user);
          setSettings((prev) => ({
            ...prev,
            userName: user.name,
            userEmail: user.email,
          }));
          const label =
            user.provider === 'google'
              ? 'Google'
              : user.provider === 'github'
              ? 'GitHub'
              : 'Email';
          showToast(`Signed in with ${label}`);
        }}
      />

      {floatingWindowOpen && (
        <div
          className="fixed inset-0 z-50 bg-black/55 backdrop-blur-[2px] flex items-center justify-center p-4"
          onClick={(e) => {
            if (e.target === e.currentTarget) setFloatingWindowOpen(false);
          }}
        >
          <div className="w-full max-w-[780px] h-[520px] rounded-[12px] bg-[var(--bg-window)] border border-[var(--border-strong)] shadow-2xl flex flex-col overflow-hidden">
            <div className="h-11 px-3 bg-[var(--bg-toolbar)] border-b border-[var(--border-hairline)] flex items-center justify-between gap-3">
              <div className="flex items-center gap-2 text-[12px] font-medium text-[var(--text-secondary)] min-w-0">
                <FogserLogo className="w-4 h-4 shrink-0" />
                <span className="truncate">Fogser Window · {floatingUrl}</span>
              </div>
              <div className="flex items-center gap-1.5 shrink-0">
                <button
                  type="button"
                  onClick={() => {
                    handleNewTab(floatingUrl);
                    setFloatingWindowOpen(false);
                  }}
                  className="px-2.5 py-1 rounded bg-[var(--bg-chip)] hover:bg-[var(--bg-hover)] text-[11px] text-[var(--text-secondary)] cursor-pointer whitespace-nowrap"
                >
                  Dock as Tab
                </button>
                <button
                  type="button"
                  onClick={() => setFloatingWindowOpen(false)}
                  aria-label="Close secondary window"
                  className="w-7 h-7 rounded text-[var(--text-muted)] hover:text-[var(--text-primary)] hover:bg-[var(--bg-hover)] flex items-center justify-center cursor-pointer"
                >
                  <X className="w-4 h-4" />
                </button>
              </div>
            </div>
            <div className="flex-1 flex flex-col min-h-0">
              {renderPageContent(floatingUrl, setFloatingUrl)}
            </div>
          </div>
        </div>
      )}
    </div>
  );
}
