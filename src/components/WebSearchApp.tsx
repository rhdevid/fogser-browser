import { FormEvent, useCallback, useEffect, useRef, useState } from 'react';
import { LogOut, Moon, Plus, Search, Sun, User, X } from 'lucide-react';
import { FogserLogo } from './FogserLogo';
import { FOGSER_SEARCH_API_URL, FogserSearchView } from './FogserSearchView';
import { AddShortcutModal } from './AddShortcutModal';
import { AuthModal } from './AuthModal';
import { OfflinePage } from './OfflinePage';
import { PWAInstallButton } from './PWAInstallButton';
import { useOnlineStatus } from '../hooks/useOnlineStatus';
import { USER_AVATAR_PATH } from '../data/defaults';
import type { AuthUser, ShortcutItem } from '../types/browser';
import { getDomainLabel, getInitialFromLabel, getSearchQueryFromUrl } from '../utils/url';

const THEME_STORAGE_KEY = 'fogser_web_theme_v1';
const SHORTCUTS_STORAGE_KEY = 'fogser_web_shortcuts_v1';
const AUTH_STORAGE_KEY = 'fogser_web_auth_v1';

function readInitialQuery(): string {
  try {
    return new URLSearchParams(window.location.search).get('q')?.trim() || '';
  } catch {
    return '';
  }
}

function readInitialDark(): boolean {
  try {
    const saved = window.localStorage.getItem(THEME_STORAGE_KEY);
    if (saved === 'light') return false;
    if (saved === 'dark') return true;
  } catch {
    // Ignore storage access errors
  }
  return true;
}

function readJsonStorage<T>(key: string, fallback: T): T {
  try {
    const raw = window.localStorage.getItem(key);
    if (!raw) return fallback;
    return JSON.parse(raw) as T;
  } catch {
    return fallback;
  }
}

function normalizeShortcutUrl(raw: string): string {
  const trimmed = raw.trim();
  if (!trimmed) return 'https://example.com';
  if (/^https?:\/\//i.test(trimmed)) return trimmed;
  return `https://${trimmed}`;
}

function openExternalSafely(url: string): void {
  const trimmed = url.trim();
  if (!trimmed || trimmed.startsWith('fogser://')) return;
  const anchor = document.createElement('a');
  anchor.href = trimmed;
  anchor.target = '_blank';
  anchor.rel = 'noopener noreferrer';
  document.body.appendChild(anchor);
  anchor.click();
  document.body.removeChild(anchor);
}

/**
 * Standalone Google-style Fogser Search web interface.
 * Renders cleanly without any browser sidebar, tab bar, address bar, or window controls.
 */
export function WebSearchApp() {
  const [query, setQuery] = useState<string>(() => readInitialQuery());
  const [draft, setDraft] = useState<string>(() => readInitialQuery());
  const [isDark, setIsDark] = useState<boolean>(() => readInitialDark());
  const [luckyLoading, setLuckyLoading] = useState(false);

  const [shortcuts, setShortcuts] = useState<ShortcutItem[]>(() =>
    readJsonStorage<ShortcutItem[]>(SHORTCUTS_STORAGE_KEY, [])
  );
  const [authUser, setAuthUser] = useState<AuthUser | null>(() =>
    readJsonStorage<AuthUser | null>(AUTH_STORAGE_KEY, null)
  );
  const [shortcutModalOpen, setShortcutModalOpen] = useState(false);
  const [authModalOpen, setAuthModalOpen] = useState(false);
  const [profileMenuOpen, setProfileMenuOpen] = useState(false);
  const [avatarFailed, setAvatarFailed] = useState(false);

  const profileRef = useRef<HTMLDivElement>(null);
  const onlineStatus = useOnlineStatus();

  const searchEndpoint =
    (import.meta.env.VITE_FOGSER_SEARCH_API_URL as string | undefined)?.trim() ||
    FOGSER_SEARCH_API_URL;

  useEffect(() => {
    const root = document.documentElement;
    root.classList.toggle('dark', isDark);
    root.dataset.themeTone = isDark ? 'carbon' : 'alabaster';
    root.dataset.accent = 'default';
    root.dataset.fontFamily = 'sans';
    try {
      window.localStorage.setItem(THEME_STORAGE_KEY, isDark ? 'dark' : 'light');
    } catch {
      // Ignore storage access errors
    }
  }, [isDark]);

  useEffect(() => {
    try {
      window.localStorage.setItem(SHORTCUTS_STORAGE_KEY, JSON.stringify(shortcuts));
    } catch {
      // Ignore storage access errors
    }
  }, [shortcuts]);

  useEffect(() => {
    try {
      if (authUser) {
        window.localStorage.setItem(AUTH_STORAGE_KEY, JSON.stringify(authUser));
      } else {
        window.localStorage.removeItem(AUTH_STORAGE_KEY);
      }
    } catch {
      // Ignore storage access errors
    }
  }, [authUser]);

  useEffect(() => {
    const onPopState = () => {
      const next = readInitialQuery();
      setQuery(next);
      setDraft(next);
    };
    window.addEventListener('popstate', onPopState);
    return () => window.removeEventListener('popstate', onPopState);
  }, []);

  useEffect(() => {
    const onPointerDown = (e: MouseEvent) => {
      if (profileRef.current && !profileRef.current.contains(e.target as Node)) {
        setProfileMenuOpen(false);
      }
    };
    document.addEventListener('mousedown', onPointerDown);
    return () => document.removeEventListener('mousedown', onPointerDown);
  }, []);

  const commitQuery = useCallback((rawQuery: string) => {
    const trimmed = rawQuery.trim();
    setQuery(trimmed);
    setDraft(trimmed);
    const nextPath = trimmed ? `/?q=${encodeURIComponent(trimmed)}` : '/';
    if (window.location.pathname + window.location.search !== nextPath) {
      window.history.pushState({}, '', nextPath);
    }
  }, []);

  const handleHomeSubmit = (e: FormEvent) => {
    e.preventDefault();
    if (!draft.trim()) return;
    commitQuery(draft);
  };

  const handleFeelingLucky = async () => {
    const trimmed = draft.trim();
    if (!trimmed) return;
    if (!searchEndpoint) {
      commitQuery(trimmed);
      return;
    }
    setLuckyLoading(true);
    try {
      const res = await fetch(`${searchEndpoint}?q=${encodeURIComponent(trimmed)}`, {
        headers: { Accept: 'application/json' },
      });
      if (res.ok) {
        const data = (await res.json()) as { results?: Array<{ url?: string }> };
        const topUrl = data.results?.find((item) => item?.url)?.url;
        if (topUrl) {
          openExternalSafely(topUrl);
          return;
        }
      }
    } catch {
      // Fall back to regular search results page
    } finally {
      setLuckyLoading(false);
    }
    commitQuery(trimmed);
  };

  const handleAddShortcut = (name: string, rawUrl: string) => {
    const url = normalizeShortcutUrl(rawUrl);
    const cleanName = name.trim() || getDomainLabel(url);
    setShortcuts((prev) => [
      ...prev,
      {
        id: `web-sc-${Date.now()}-${Math.random().toString(36).slice(2, 6)}`,
        name: cleanName,
        url,
        createdAt: Date.now(),
      },
    ]);
  };

  const handleRemoveShortcut = (id: string) => {
    setShortcuts((prev) => prev.filter((item) => item.id !== id));
  };

  const displayInitial = authUser ? getInitialFromLabel(authUser.name) : '';

  const headerControls = (
    <div className="flex items-center gap-1.5 shrink-0">
      <PWAInstallButton compact />
      <button
        type="button"
        onClick={() => setIsDark((prev) => !prev)}
        aria-label={isDark ? 'Switch to light theme' : 'Switch to dark theme'}
        title={isDark ? 'Light mode' : 'Dark mode'}
        className="w-9 h-9 rounded-full flex items-center justify-center text-[var(--text-muted)] hover:text-[var(--text-primary)] hover:bg-[var(--bg-hover)] transition-colors cursor-pointer"
      >
        {isDark ? (
          <Sun className="w-[18px] h-[18px]" strokeWidth={1.75} />
        ) : (
          <Moon className="w-[18px] h-[18px]" strokeWidth={1.75} />
        )}
      </button>

      <div className="relative" ref={profileRef}>
        <button
          type="button"
          onClick={() => setProfileMenuOpen((v) => !v)}
          aria-label="Fogser account menu"
          title={authUser ? authUser.name : 'Sign in'}
          className="w-9 h-9 rounded-full p-0.5 border border-[var(--border-hairline)] hover:border-[var(--border-strong)] bg-[var(--bg-surface)] flex items-center justify-center overflow-hidden transition-colors cursor-pointer"
        >
          {authUser ? (
            !avatarFailed ? (
              <img
                src={USER_AVATAR_PATH}
                alt={authUser.name}
                onError={() => setAvatarFailed(true)}
                className="w-full h-full rounded-full object-cover"
              />
            ) : (
              <span className="w-full h-full rounded-full bg-[var(--bg-active-tab)] text-[var(--text-primary)] text-[13px] font-semibold flex items-center justify-center">
                {displayInitial}
              </span>
            )
          ) : (
            <User className="w-[18px] h-[18px] text-[var(--text-secondary)]" strokeWidth={1.75} />
          )}
        </button>

        {profileMenuOpen && (
          <div className="absolute right-0 mt-2 w-64 rounded-[14px] bg-[var(--bg-elevated)] border border-[var(--border-strong)] p-3 shadow-2xl z-50">
            {authUser ? (
              <div className="space-y-3">
                <div className="flex items-center gap-3 pb-3 border-b border-[var(--border-hairline)]">
                  <div className="w-10 h-10 rounded-full bg-[var(--bg-active-tab)] border border-[var(--border-hairline)] flex items-center justify-center overflow-hidden shrink-0">
                    {!avatarFailed ? (
                      <img
                        src={USER_AVATAR_PATH}
                        alt={authUser.name}
                        onError={() => setAvatarFailed(true)}
                        className="w-full h-full object-cover"
                      />
                    ) : (
                      <span className="text-[14px] font-semibold text-[var(--text-primary)]">
                        {displayInitial}
                      </span>
                    )}
                  </div>
                  <div className="min-w-0">
                    <div className="text-[13.5px] font-semibold text-[var(--text-primary)] truncate">
                      {authUser.name}
                    </div>
                    <div className="text-[12px] text-[var(--text-muted)] truncate">
                      {authUser.email}
                    </div>
                  </div>
                </div>

                <div className="space-y-1">
                  <button
                    type="button"
                    onClick={() => {
                      setProfileMenuOpen(false);
                      setAuthModalOpen(true);
                    }}
                    className="w-full h-9 px-3 rounded-[8px] text-left text-[13px] font-medium text-[var(--text-secondary)] hover:text-[var(--text-primary)] hover:bg-[var(--bg-hover)] transition-colors cursor-pointer"
                  >
                    Switch account
                  </button>
                  <button
                    type="button"
                    onClick={() => {
                      setAuthUser(null);
                      setProfileMenuOpen(false);
                    }}
                    className="w-full h-9 px-3 rounded-[8px] text-left text-[13px] font-medium text-[var(--text-secondary)] hover:text-[var(--text-primary)] hover:bg-[var(--bg-hover)] flex items-center gap-2 transition-colors cursor-pointer"
                  >
                    <LogOut className="w-3.5 h-3.5 text-[var(--text-muted)]" />
                    <span>Sign out</span>
                  </button>
                </div>
              </div>
            ) : (
              <div className="space-y-3">
                <div>
                  <div className="text-[13.5px] font-semibold text-[var(--text-primary)]">
                    Fogser Account
                  </div>
                  <div className="mt-0.5 text-[12px] text-[var(--text-muted)]">
                    Sign in locally to personalize your search profile.
                  </div>
                </div>
                <button
                  type="button"
                  onClick={() => {
                    setProfileMenuOpen(false);
                    setAuthModalOpen(true);
                  }}
                  className="w-full h-9 rounded-[8px] bg-[var(--accent)] hover:opacity-90 text-[#111318] text-[13px] font-semibold transition-opacity cursor-pointer"
                >
                  Sign in
                </button>
              </div>
            )}
          </div>
        )}
      </div>
    </div>
  );

  const modals = (
    <>
      <AddShortcutModal
        open={shortcutModalOpen}
        onClose={() => setShortcutModalOpen(false)}
        onSave={handleAddShortcut}
      />
      <AuthModal
        open={authModalOpen}
        onClose={() => setAuthModalOpen(false)}
        onSignIn={(user) => {
          setAuthUser(user);
          setAvatarFailed(false);
        }}
      />
    </>
  );

  // Chrome-style offline / network-changed screen
  if (!onlineStatus.isOnline || onlineStatus.networkChanged) {
    return (
      <div className="h-full w-full flex flex-col bg-[var(--bg-viewport)] text-[var(--text-primary)]">
        <header className="h-14 px-5 flex items-center justify-between shrink-0">
          <div className="flex items-center gap-2 text-[14px] font-semibold text-[var(--text-primary)]">
            <FogserLogo className="w-5 h-5" />
            <span>Fogser</span>
          </div>
          {headerControls}
        </header>
        <div className="flex-1 min-h-0">
          <OfflinePage
            errorCode={onlineStatus.errorCode}
            connectionType={onlineStatus.connectionType}
            targetUrl={query ? `${window.location.origin}/?q=${encodeURIComponent(query)}` : window.location.origin}
            onRetry={() => {
              onlineStatus.clearNetworkChanged();
              if (navigator.onLine) {
                window.location.reload();
              }
            }}
          />
        </div>
        {modals}
      </div>
    );
  }

  // Active search results view (full-width standalone SERP)
  if (query) {
    return (
      <div className="h-full w-full flex flex-col bg-[var(--bg-viewport)] text-[var(--text-primary)]">
        <FogserSearchView
          query={query}
          shortcuts={shortcuts}
          bookmarks={[]}
          history={[]}
          extensions={[]}
          readerTint={false}
          standaloneWeb
          headerRight={headerControls}
          onSearch={(nextUrl) => {
            if (nextUrl === 'fogser://search') {
              commitQuery('');
              return;
            }
            const nextQ = nextUrl.startsWith('fogser://')
              ? getSearchQueryFromUrl(nextUrl)
              : nextUrl;
            commitQuery(nextQ);
          }}
          onOpenUrl={(url) => openExternalSafely(url)}
        />
        {modals}
      </div>
    );
  }

  // Clean Google.com-style empty search homepage with shortcuts & account button
  return (
    <div className="min-h-full w-full flex flex-col bg-[var(--bg-viewport)] text-[var(--text-primary)]">
      <header className="h-14 px-5 flex items-center justify-end shrink-0">
        {headerControls}
      </header>

      <main className="flex-1 flex flex-col items-center justify-center px-5 pb-16">
        <div className="w-full max-w-[584px] flex flex-col items-center">
          <div className="flex items-center gap-3.5 mb-8 select-none">
            <FogserLogo className="w-11 h-11" />
            <h1 className="text-[44px] sm:text-[50px] font-semibold tracking-[-0.035em] leading-none text-[var(--text-primary)]">
              Fogser
            </h1>
          </div>

          <form onSubmit={handleHomeSubmit} className="w-full">
            <div className="flex items-center gap-3 h-[48px] px-4 rounded-full bg-[var(--bg-surface)] border border-[var(--border-hairline)] hover:border-[var(--border-strong)] focus-within:border-[var(--border-strong)] shadow-[0_2px_10px_rgba(0,0,0,0.06)] dark:shadow-[0_2px_14px_rgba(0,0,0,0.35)] transition-colors">
              <Search className="w-[18px] h-[18px] text-[var(--text-muted)] shrink-0" strokeWidth={1.85} />
              <input
                type="text"
                value={draft}
                onChange={(e) => setDraft(e.target.value)}
                placeholder="Search the web privately..."
                aria-label="Search Fogser"
                autoFocus
                className="flex-1 min-w-0 bg-transparent border-0 outline-none text-[15.5px] text-[var(--text-primary)] placeholder:text-[var(--text-muted)]"
              />
              {draft && (
                <button
                  type="button"
                  onClick={() => setDraft('')}
                  aria-label="Clear search"
                  className="w-7 h-7 rounded-full flex items-center justify-center text-[var(--text-muted)] hover:text-[var(--text-primary)] hover:bg-[var(--bg-hover)] transition-colors cursor-pointer shrink-0"
                >
                  <X className="w-4 h-4" />
                </button>
              )}
            </div>

            <div className="mt-7 flex items-center justify-center gap-3">
              <button
                type="submit"
                className="h-9 px-5 rounded-[6px] bg-[var(--bg-surface)] hover:bg-[var(--bg-surface-hover)] border border-[var(--border-hairline)] hover:border-[var(--border-strong)] text-[13.5px] font-medium text-[var(--text-secondary)] hover:text-[var(--text-primary)] transition-colors cursor-pointer"
              >
                Fogser Search
              </button>
              <button
                type="button"
                onClick={handleFeelingLucky}
                disabled={luckyLoading}
                className="h-9 px-5 rounded-[6px] bg-[var(--bg-surface)] hover:bg-[var(--bg-surface-hover)] border border-[var(--border-hairline)] hover:border-[var(--border-strong)] text-[13.5px] font-medium text-[var(--text-secondary)] hover:text-[var(--text-primary)] disabled:opacity-60 transition-colors cursor-pointer"
              >
                {luckyLoading ? 'Searching...' : "I'm Feeling Lucky"}
              </button>
            </div>
          </form>

          {/* Google-style Circular Shortcuts Grid */}
          <section
            aria-label="Search shortcuts"
            className="mt-8 w-full max-w-[520px] flex flex-wrap items-start justify-center gap-2 sm:gap-3"
          >
            {shortcuts.map((item) => (
              <div key={item.id} className="group relative w-[92px] sm:w-[96px]">
                <button
                  type="button"
                  onClick={() => openExternalSafely(item.url)}
                  title={item.url}
                  className="w-full py-2.5 px-1.5 rounded-[10px] hover:bg-[var(--bg-hover)] flex flex-col items-center gap-2 transition-colors cursor-pointer"
                >
                  <span className="w-12 h-12 rounded-full bg-[var(--bg-surface)] border border-[var(--border-hairline)] group-hover:border-[var(--border-strong)] flex items-center justify-center text-[17px] font-semibold text-[var(--text-primary)] transition-colors">
                    {getInitialFromLabel(item.name || getDomainLabel(item.url))}
                  </span>
                  <span className="w-full text-center text-[12px] font-medium text-[var(--text-secondary)] group-hover:text-[var(--text-primary)] truncate">
                    {item.name}
                  </span>
                </button>
                <button
                  type="button"
                  onClick={(e) => {
                    e.stopPropagation();
                    handleRemoveShortcut(item.id);
                  }}
                  aria-label={`Remove ${item.name}`}
                  title={`Remove ${item.name}`}
                  className="absolute top-1 right-1 w-5 h-5 rounded-full bg-[var(--bg-elevated)] border border-[var(--border-hairline)] text-[var(--text-muted)] hover:text-[var(--text-primary)] hover:border-[var(--border-strong)] flex items-center justify-center opacity-0 group-hover:opacity-100 focus:opacity-100 transition-opacity cursor-pointer"
                >
                  <X className="w-3 h-3" />
                </button>
              </div>
            ))}

            <button
              type="button"
              onClick={() => setShortcutModalOpen(true)}
              className="group w-[92px] sm:w-[96px] py-2.5 px-1.5 rounded-[10px] hover:bg-[var(--bg-hover)] flex flex-col items-center gap-2 transition-colors cursor-pointer"
            >
              <span className="w-12 h-12 rounded-full bg-[var(--bg-surface)] border border-dashed border-[var(--border-strong)] group-hover:border-[var(--accent)] flex items-center justify-center text-[var(--text-secondary)] group-hover:text-[var(--text-primary)] transition-colors">
                <Plus className="w-5 h-5" strokeWidth={1.85} />
              </span>
              <span className="w-full text-center text-[12px] font-medium text-[var(--text-secondary)] group-hover:text-[var(--text-primary)] truncate">
                Add shortcut
              </span>
            </button>
          </section>

          <p className="mt-7 text-[12.5px] text-[var(--text-muted)]">
            Private search · Zero trackers
          </p>
        </div>
      </main>

      <footer className="h-11 px-6 border-t border-[var(--border-hairline)] flex items-center justify-between text-[12.5px] text-[var(--text-muted)] shrink-0">
        <span>Fogser Search</span>
        <span>Private Web Index</span>
      </footer>

      {modals}
    </div>
  );
}
