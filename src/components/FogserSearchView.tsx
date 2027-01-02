import { FormEvent, useEffect, useMemo, useState } from 'react';
import {
  AlertCircle,
  Bookmark,
  Clock,
  Code2,
  Compass,
  ExternalLink,
  Globe,
  Image as ImageIcon,
  Loader2,
  MapPin,
  Newspaper,
  PlaySquare,
  Search,
  ShieldCheck,
  Sparkles,
  X,
} from 'lucide-react';
import type {
  BookmarkItem,
  ExtensionItem,
  HistoryEntry,
  ShortcutItem,
} from '../types/browser';
import { buildFogserSearchUrl, getDomainLabel } from '../utils/url';
import { FogserLogo } from './FogserLogo';
import { OfflinePage } from './OfflinePage';
import { useOnlineStatus } from '../hooks/useOnlineStatus';

type SearchTab = 'all' | 'images' | 'videos' | 'news' | 'maps' | 'code';

interface SearchResult {
  url: string;
  domain: string;
  title: string;
  description: string;
  boosted: boolean;
}

interface ImageResult {
  image_url: string;
  page_url: string;
  domain: string;
  alt_text: string;
  title: string;
  width?: number;
  height?: number;
}

interface AISource {
  index: number;
  title: string;
  url: string;
  domain: string;
  description?: string;
}

interface AISummaryResponse {
  query?: string;
  assistant?: string;
  provider?: string;
  model?: string | null;
  answer?: string;
  sources?: AISource[];
  error?: string;
}

interface SearchResponse {
  results: SearchResult[];
  images?: ImageResult[];
  source?: string;
}

interface FogserSearchViewProps {
  query: string;
  shortcuts: ShortcutItem[];
  bookmarks: BookmarkItem[];
  history: HistoryEntry[];
  extensions: ExtensionItem[];
  readerTint: boolean;
  standaloneWeb?: boolean;
  headerRight?: React.ReactNode;
  onSearch: (nextUrl: string) => void;
  onOpenUrl: (url: string) => void;
}

const INTERNAL_INDEX = [
  {
    title: 'Bookmarks',
    url: 'fogser://bookmarks',
    description: 'Manage saved links across Bookmarks Bar, Development, Design Inspiration, and Other Bookmarks.',
    keywords: 'bookmark saved links folders import export json star',
  },
  {
    title: 'History',
    url: 'fogser://history',
    description: 'Browse visited websites and past Fogser searches grouped by date.',
    keywords: 'history visited recent log clear data browsing',
  },
  {
    title: 'Downloads',
    url: 'fogser://downloads',
    description: 'View downloaded files and manage saved items.',
    keywords: 'downloads files save backups',
  },
  {
    title: 'Extensions',
    url: 'fogser://extensions',
    description: 'Load unpacked extensions, toggle Developer mode, and install optional modules.',
    keywords: 'extensions addons plugins focus mode quick notes privacy shield reader tint developer mode',
  },
  {
    title: 'Settings',
    url: 'fogser://settings',
    description: 'Configure profile, startup behavior, appearance, search engine, privacy, downloads, and system options.',
    keywords: 'settings profile theme dark light appearance sidebar left right font zoom search engine privacy security',
  },
  {
    title: 'Help & Documentation',
    url: 'fogser://help',
    description: 'Complete guide to Fogser Search, tabs, Split View, accounts, keyboard shortcuts, and troubleshooting.',
    keywords: 'help docs guide documentation faq keyboard shortcuts troubleshooting',
  },
  {
    title: 'New Tab',
    url: 'fogser://newtab',
    description: 'Minimal greeting canvas with live clock, Fogser Search bar, and pinned shortcuts.',
    keywords: 'new tab home start shortcuts clock greeting search',
  },
];

const SEARCH_TABS: Array<{ id: SearchTab; label: string; icon: typeof Search }> = [
  { id: 'all', label: 'All', icon: Search },
  { id: 'images', label: 'Images', icon: ImageIcon },
  { id: 'videos', label: 'Videos', icon: PlaySquare },
  { id: 'news', label: 'News', icon: Newspaper },
  { id: 'maps', label: 'Maps', icon: MapPin },
  { id: 'code', label: 'Code', icon: Code2 },
];

function formatBreadcrumb(rawUrl: string, fallbackDomain: string): string {
  const baseDomain = (fallbackDomain || getDomainLabel(rawUrl)).replace(/^www\./, '');
  try {
    const parsed = new URL(rawUrl);
    const host = parsed.hostname.replace(/^www\./, '') || baseDomain;
    const segments = parsed.pathname
      .split('/')
      .filter(Boolean)
      .slice(0, 3)
      .map((seg) => decodeURIComponent(seg));
    return segments.length > 0 ? `${host} › ${segments.join(' › ')}` : host;
  } catch {
    return baseDomain;
  }
}

function getCategoryLinks(tab: SearchTab, rawQuery: string) {
  const encoded = encodeURIComponent(rawQuery.trim());
  if (!encoded) return [];

  switch (tab) {
    case 'images':
      return [
        { name: 'DuckDuckGo Images', domain: 'duckduckgo.com', url: `https://duckduckgo.com/?q=${encoded}&iax=images&ia=images`, note: 'Private image search with clean grid preview.' },
        { name: 'Google Images', domain: 'images.google.com', url: `https://www.google.com/search?tbm=isch&q=${encoded}`, note: 'Visual results and high-resolution photos across the web.' },
        { name: 'Unsplash', domain: 'unsplash.com', url: `https://unsplash.com/s/photos/${encoded}`, note: 'Free high-resolution photography and artwork.' },
        { name: 'Wikimedia Commons', domain: 'commons.wikimedia.org', url: `https://commons.wikimedia.org/w/index.php?search=${encoded}&title=Special:MediaSearch&type=image`, note: 'Public domain and Creative Commons media files.' },
      ];
    case 'videos':
      return [
        { name: 'YouTube', domain: 'youtube.com', url: `https://www.youtube.com/results?search_query=${encoded}`, note: 'Tutorials, reviews, talks, and video channels.' },
        { name: 'DuckDuckGo Videos', domain: 'duckduckgo.com', url: `https://duckduckgo.com/?q=${encoded}&iax=videos&ia=videos`, note: 'Private video discovery across multiple platforms.' },
        { name: 'Vimeo', domain: 'vimeo.com', url: `https://vimeo.com/search?q=${encoded}`, note: 'Independent films, design reels, and creator videos.' },
        { name: 'Dailymotion', domain: 'dailymotion.com', url: `https://www.dailymotion.com/search/${encoded}`, note: 'News clips, entertainment, and trending video feeds.' },
      ];
    case 'news':
      return [
        { name: 'Google News', domain: 'news.google.com', url: `https://news.google.com/search?q=${encoded}`, note: 'Latest headlines and coverage from global publishers.' },
        { name: 'DuckDuckGo News', domain: 'duckduckgo.com', url: `https://duckduckgo.com/?q=${encoded}&iar=news&ia=news`, note: 'Private news search sorted by relevance and recency.' },
        { name: 'Reuters', domain: 'reuters.com', url: `https://www.reuters.com/site-search/?query=${encoded}`, note: 'International reporting, business, and technology news.' },
        { name: 'BBC News', domain: 'bbc.com', url: `https://www.bbc.co.uk/search?q=${encoded}`, note: 'World news, analysis, and live updates.' },
      ];
    case 'maps':
      return [
        { name: 'OpenStreetMap', domain: 'openstreetmap.org', url: `https://www.openstreetmap.org/search?query=${encoded}`, note: 'Open collaborative world map with street-level detail.' },
        { name: 'Google Maps', domain: 'maps.google.com', url: `https://www.google.com/maps/search/${encoded}`, note: 'Places, reviews, directions, and transit routing.' },
        { name: 'Bing Maps', domain: 'bing.com/maps', url: `https://www.bing.com/maps?q=${encoded}`, note: 'Satellite views, landmarks, and driving routes.' },
      ];
    case 'code':
      return [
        { name: 'GitHub', domain: 'github.com', url: `https://github.com/search?q=${encoded}&type=repositories`, note: 'Open-source repositories, issues, and code snippets.' },
        { name: 'MDN Web Docs', domain: 'developer.mozilla.org', url: `https://developer.mozilla.org/en-US/search?q=${encoded}`, note: 'Web platform references for HTML, CSS, JavaScript, and APIs.' },
        { name: 'Stack Overflow', domain: 'stackoverflow.com', url: `https://stackoverflow.com/search?q=${encoded}`, note: 'Developer Q&A, debugging solutions, and examples.' },
        { name: 'crates.io', domain: 'crates.io', url: `https://crates.io/search?q=${encoded}`, note: 'Package registry and documentation search.' },
        { name: 'npm Registry', domain: 'npmjs.com', url: `https://www.npmjs.com/search?q=${encoded}`, note: 'JavaScript and TypeScript libraries and packages.' },
      ];
    default:
      return [];
  }
}

export function FogserSearchView({
  query,
  shortcuts,
  bookmarks,
  history,
  extensions,
  readerTint,
  standaloneWeb = false,
  headerRight,
  onSearch,
  onOpenUrl,
}: FogserSearchViewProps) {
  const [draft, setDraft] = useState(query);
  const [activeTab, setActiveTab] = useState<SearchTab>('all');
  const [apiResults, setApiResults] = useState<SearchResult[]>([]);
  const [apiImages, setApiImages] = useState<ImageResult[]>([]);
  const [apiLoading, setApiLoading] = useState(false);
  const [apiError, setApiError] = useState<string | null>(null);
  const [elapsedMs, setElapsedMs] = useState<number | null>(null);
  const [imagesLoading, setImagesLoading] = useState(false);
  const [aiData, setAiData] = useState<AISummaryResponse | null>(null);
  const [aiLoading, setAiLoading] = useState(false);
  const [aiExpanded, setAiExpanded] = useState(true);
  const onlineStatus = useOnlineStatus();

  const searchEndpoint =
    (import.meta.env.VITE_FOGSER_SEARCH_API_URL as string | undefined)?.trim() ||
    FOGSER_SEARCH_API_URL;
  const gatewayBase = useMemo(
    () => searchEndpoint.replace(/\/search\/?$/i, ''),
    [searchEndpoint]
  );

  useEffect(() => {
    setDraft(query);
  }, [query]);

  useEffect(() => {
    setActiveTab('all');
    setAiExpanded(true);
  }, [query]);

  useEffect(() => {
    const trimmed = query.trim();
    if (!trimmed) {
      setApiResults([]);
      setApiImages([]);
      setApiLoading(false);
      setApiError(null);
      setElapsedMs(null);
      setAiData(null);
      setAiLoading(false);
      return;
    }

    if (!searchEndpoint) {
      setApiResults([]);
      setApiImages([]);
      setApiLoading(false);
      setApiError('Fogser Search API endpoint is not configured. Set VITE_FOGSER_SEARCH_API_URL or use the private frontend build.');
      setElapsedMs(null);
      setAiData(null);
      setAiLoading(false);
      return;
    }

    const controller = new AbortController();
    const startedAt = performance.now();
    setApiLoading(true);
    setApiError(null);

    fetch(`${searchEndpoint}?q=${encodeURIComponent(trimmed)}`, {
      signal: controller.signal,
      headers: { Accept: 'application/json' },
    })
      .then(async (res) => {
        if (!res.ok) {
          throw new Error(`HTTP ${res.status}`);
        }
        const data = (await res.json()) as Partial<SearchResponse>;
        const duration = Math.max(1, Math.round(performance.now() - startedAt));
        setApiResults(Array.isArray(data.results) ? data.results : []);
        setApiImages(Array.isArray(data.images) ? data.images : []);
        setElapsedMs(duration);
        setApiLoading(false);
      })
      .catch((err: unknown) => {
        if (controller.signal.aborted) return;
        const duration = Math.max(1, Math.round(performance.now() - startedAt));
        setApiResults([]);
        setApiImages([]);
        setElapsedMs(duration);
        setApiLoading(false);
        setApiError(
          err instanceof Error
            ? err.message
            : 'Unable to reach Fogser Search API.'
        );
      });

    // Fetch Fogser V1.0 RAG summary in parallel without blocking organic results.
    setAiLoading(true);
    setAiData(null);
    fetch(`${gatewayBase}/ai?q=${encodeURIComponent(trimmed)}`, {
      signal: controller.signal,
      headers: { Accept: 'application/json' },
    })
      .then(async (res) => {
        if (!res.ok) {
          throw new Error(`HTTP ${res.status}`);
        }
        const data = (await res.json()) as AISummaryResponse;
        setAiData(data);
        setAiLoading(false);
      })
      .catch(() => {
        if (controller.signal.aborted) return;
        setAiData(null);
        setAiLoading(false);
      });

    return () => controller.abort();
  }, [gatewayBase, query, searchEndpoint]);

  // Query the dedicated D1 images endpoint when opening the Images tab.
  useEffect(() => {
    const trimmed = query.trim();
    if (activeTab !== 'images' || !trimmed || !gatewayBase) return;
    const controller = new AbortController();
    setImagesLoading(true);

    fetch(`${gatewayBase}/images?q=${encodeURIComponent(trimmed)}`, {
      signal: controller.signal,
      headers: { Accept: 'application/json' },
    })
      .then(async (res) => {
        if (!res.ok) throw new Error(`HTTP ${res.status}`);
        const data = (await res.json()) as { images?: ImageResult[] };
        if (Array.isArray(data.images) && data.images.length > 0) {
          setApiImages(data.images);
        }
        setImagesLoading(false);
      })
      .catch(() => {
        if (controller.signal.aborted) return;
        setImagesLoading(false);
      });

    return () => controller.abort();
  }, [activeTab, gatewayBase, query]);

  const q = query.trim().toLowerCase();

  const pageMatches = useMemo(() => {
    if (!q) return INTERNAL_INDEX;
    return INTERNAL_INDEX.filter(
      (item) =>
        item.title.toLowerCase().includes(q) ||
        item.description.toLowerCase().includes(q) ||
        item.keywords.includes(q) ||
        item.url.toLowerCase().includes(q)
    );
  }, [q]);

  const shortcutMatches = useMemo(() => {
    if (!q) return shortcuts;
    return shortcuts.filter(
      (item) =>
        item.name.toLowerCase().includes(q) || item.url.toLowerCase().includes(q)
    );
  }, [q, shortcuts]);

  const bookmarkMatches = useMemo(() => {
    if (!q) return bookmarks;
    return bookmarks.filter(
      (item) =>
        item.title.toLowerCase().includes(q) ||
        item.url.toLowerCase().includes(q) ||
        item.folder.toLowerCase().includes(q)
    );
  }, [bookmarks, q]);

  const historyMatches = useMemo(() => {
    const filtered = !q
      ? history
      : history.filter(
          (item) =>
            item.title.toLowerCase().includes(q) || item.url.toLowerCase().includes(q)
        );
    return filtered.slice(0, 6);
  }, [history, q]);

  const extensionMatches = useMemo(() => {
    if (!q) return [];
    return extensions.filter(
      (ext) =>
        ext.name.toLowerCase().includes(q) || ext.description.toLowerCase().includes(q)
    );
  }, [extensions, q]);

  const categoryLinks = useMemo(
    () => getCategoryLinks(activeTab, query),
    [activeTab, query]
  );

  const localMatchCount =
    pageMatches.length +
    shortcutMatches.length +
    bookmarkMatches.length +
    historyMatches.length +
    extensionMatches.length;

  const isFogserEntity = q.includes('fogser');
  const featuredResult = useMemo(() => {
    if (apiResults.length === 0) return null;
    return apiResults.find((item) => item.boosted) || apiResults[0];
  }, [apiResults]);

  const handleSubmit = (e: FormEvent) => {
    e.preventDefault();
    const trimmed = draft.trim();
    if (!trimmed) {
      onSearch('fogser://search');
      return;
    }
    onSearch(buildFogserSearchUrl(trimmed));
  };

  // Empty search start view
  if (!q) {
    return (
      <div
        className={`flex-1 overflow-y-auto fogser-scroll transition-colors duration-200 ${
          readerTint ? 'bg-[var(--reader-tint-bg)]' : ''
        }`}
      >
        <div className="max-w-[780px] mx-auto px-6 sm:px-10 pt-16 pb-14">
          <div className="text-center mb-10">
            <div className="flex items-center justify-center gap-3 text-[var(--text-primary)] mb-5">
              <FogserLogo className="w-8 h-8" />
              <span className="text-[28px] font-semibold tracking-[-0.025em]">
                Fogser
              </span>
            </div>

            <form
              onSubmit={handleSubmit}
              className="flex items-center gap-2 h-12 px-4 rounded-[10px] bg-[var(--bg-input)] border border-[var(--border-hairline)] focus-within:border-[var(--border-strong)] transition-colors max-w-[580px] mx-auto"
            >
              <Search className="w-4 h-4 text-[var(--text-muted)] shrink-0" />
              <input
                type="text"
                value={draft}
                onChange={(e) => setDraft(e.target.value)}
                placeholder="Search the web privately with Fogser..."
                aria-label="Fogser Search query"
                className="flex-1 min-w-0 bg-transparent border-0 outline-none text-[14.5px] text-[var(--text-primary)] placeholder:text-[var(--text-muted)]"
              />
              {draft && (
                <button
                  type="button"
                  onClick={() => setDraft('')}
                  aria-label="Clear search"
                  className="p-1 text-[var(--text-muted)] hover:text-[var(--text-primary)] transition-colors cursor-pointer"
                >
                  <X className="w-4 h-4" />
                </button>
              )}
              <button
                type="submit"
                className="h-8 px-3.5 rounded-[7px] bg-[var(--btn-primary-bg)] hover:bg-[var(--btn-primary-hover)] text-[var(--btn-primary-fg)] text-[12.5px] font-semibold transition-colors cursor-pointer shrink-0"
              >
                Search
              </button>
            </form>

            <p className="text-[12.5px] text-[var(--text-muted)] mt-3.5">
              Private Search · Zero Trackers · Instant browser lookup
            </p>
          </div>

          <section>
            <div className="text-[12px] font-medium text-[var(--text-muted)] mb-3">
              Quick destinations
            </div>
            <div className="rounded-[10px] bg-[var(--bg-surface)] border border-[var(--border-hairline)] divide-y divide-[var(--border-hairline)] overflow-hidden">
              {INTERNAL_INDEX.map((item) => (
                <button
                  key={item.url}
                  type="button"
                  onClick={() => onOpenUrl(item.url)}
                  className="w-full px-4 py-3 flex items-center gap-3.5 text-left hover:bg-[var(--bg-hover)] transition-colors cursor-pointer"
                >
                  <Compass className="w-4 h-4 text-[var(--text-muted)] shrink-0" />
                  <div className="min-w-0 flex-1">
                    <div className="flex flex-wrap items-center gap-2">
                      <span className="text-[13.5px] font-medium text-[var(--text-primary)]">
                        {item.title}
                      </span>
                      <span className="text-[11.5px] font-mono text-[var(--text-muted)]">
                        {item.url}
                      </span>
                    </div>
                    <p className="text-[12px] text-[var(--text-muted)] truncate mt-0.5">
                      {item.description}
                    </p>
                  </div>
                </button>
              ))}
            </div>
          </section>
        </div>
      </div>
    );
  }

  const secondsText = elapsedMs !== null ? `${(elapsedMs / 1000).toFixed(2)} seconds` : null;
  const effectiveLocalCount = standaloneWeb ? 0 : localMatchCount;
  const totalCount = activeTab === 'all' ? apiResults.length + effectiveLocalCount : categoryLinks.length;

  return (
    <div
      className={`flex-1 overflow-y-auto fogser-scroll transition-colors duration-200 ${
        readerTint ? 'bg-[var(--reader-tint-bg)]' : ''
      }`}
    >
      {/* Google-style Top Search Header */}
      <header className="border-b border-[var(--border-hairline)] bg-[var(--bg-viewport)]">
        <div className="max-w-[1140px] mx-auto px-6 sm:px-10 pt-5">
          <div className="flex flex-col sm:flex-row sm:items-center gap-4 sm:gap-7 pb-4">
            <button
              type="button"
              onClick={() => onSearch('fogser://search')}
              className="flex items-center gap-2.5 text-[var(--text-primary)] shrink-0 cursor-pointer hover:opacity-85 transition-opacity self-start sm:self-auto"
              aria-label="Fogser Search home"
            >
              <FogserLogo className="w-7 h-7" />
              <span className="text-[22px] font-semibold tracking-[-0.025em] leading-none">
                Fogser
              </span>
            </button>

            <form
              onSubmit={handleSubmit}
              className="flex-1 max-w-[620px] flex items-center gap-2 h-11 px-3.5 rounded-[10px] bg-[var(--bg-input)] border border-[var(--border-hairline)] focus-within:border-[var(--border-strong)] transition-colors"
            >
              <input
                type="text"
                value={draft}
                onChange={(e) => setDraft(e.target.value)}
                placeholder="Search with Fogser..."
                aria-label="Fogser Search query"
                className="flex-1 min-w-0 bg-transparent border-0 outline-none text-[14.5px] text-[var(--text-primary)] placeholder:text-[var(--text-muted)]"
              />
              {draft && (
                <button
                  type="button"
                  onClick={() => setDraft('')}
                  aria-label="Clear search query"
                  className="p-1 text-[var(--text-muted)] hover:text-[var(--text-primary)] transition-colors cursor-pointer shrink-0"
                >
                  <X className="w-4 h-4" />
                </button>
              )}
              <span className="w-px h-5 bg-[var(--border-hairline)] shrink-0" />
              <button
                type="submit"
                className="h-7 px-3 rounded-[6px] bg-[var(--btn-primary-bg)] hover:bg-[var(--btn-primary-hover)] text-[var(--btn-primary-fg)] text-[12.5px] font-semibold transition-colors cursor-pointer shrink-0"
              >
                Search
              </button>
            </form>

            {headerRight && (
              <div className="sm:ml-auto flex items-center shrink-0">
                {headerRight}
              </div>
            )}
          </div>

          {/* Category Tabs */}
          <nav
            aria-label="Search categories"
            className="flex items-center gap-6 overflow-x-auto fogser-scroll"
          >
            {SEARCH_TABS.map(({ id, label, icon: Icon }) => {
              const isActive = activeTab === id;
              return (
                <button
                  key={id}
                  type="button"
                  onClick={() => setActiveTab(id)}
                  className={`flex items-center gap-1.5 pb-2.5 text-[13px] font-medium whitespace-nowrap shrink-0 border-b-2 transition-colors cursor-pointer ${
                    isActive
                      ? 'border-[var(--accent)] text-[var(--text-primary)]'
                      : 'border-transparent text-[var(--text-muted)] hover:text-[var(--text-secondary)]'
                  }`}
                >
                  <Icon className="w-3.5 h-3.5" />
                  <span>{label}</span>
                </button>
              );
            })}
          </nav>
        </div>
      </header>

      {/* Main SERP Body */}
      <main className="max-w-[1140px] mx-auto px-6 sm:px-10 pt-4 pb-16">
        {/* Stats Line */}
        <div className="text-[12.5px] text-[var(--text-muted)] mb-6 tabular-nums">
          {activeTab === 'all' && apiLoading
            ? 'Searching Fogser index...'
            : `${totalCount} ${totalCount === 1 ? 'result' : 'results'}${
                activeTab === 'all' && secondsText ? ` (${secondsText})` : ''
              } · Private Search · Zero Trackers`}
        </div>

        {/* Two-column Google-style layout */}
        <div className="grid lg:grid-cols-[minmax(0,1fr)_320px] gap-10 xl:gap-12 items-start">
          {/* Left Column: Organic Unboxed Results */}
          <div className="min-w-0">
            {activeTab === 'all' ? (
              <div className="space-y-8">
                {/* Fogser AI Overview (Read-only, generated only on search — no follow-up chat) */}
                {(aiLoading || (aiData && aiData.answer)) && (
                  <section
                    aria-label="Fogser AI Overview"
                    className="max-w-[650px] rounded-[14px] bg-[var(--bg-surface)] border border-[var(--border-hairline)] overflow-hidden shadow-[0_1px_2px_rgba(0,0,0,0.08)]"
                  >
                    <div className="px-4 py-3 border-b border-[var(--border-hairline)] flex items-center justify-between gap-3">
                      <div className="flex items-center gap-2 min-w-0">
                        <span className="w-6 h-6 rounded-full bg-blue-500/15 dark:bg-[#7ab3ff]/15 text-blue-600 dark:text-[#7ab3ff] flex items-center justify-center shrink-0">
                          <Sparkles className="w-3.5 h-3.5" />
                        </span>
                        <span className="text-[13.5px] font-semibold text-[var(--text-primary)] truncate">
                          AI Overview
                        </span>
                        <span className="text-[11px] font-medium px-2 py-0.5 rounded-[5px] bg-[var(--bg-input)] border border-[var(--border-hairline)] text-[var(--text-muted)] shrink-0">
                          Fogser v1.0.0
                        </span>
                      </div>
                      <button
                        type="button"
                        onClick={() => setAiExpanded((v) => !v)}
                        className="text-[12px] font-medium text-[var(--text-muted)] hover:text-[var(--text-primary)] transition-colors cursor-pointer shrink-0"
                      >
                        {aiExpanded ? 'Hide' : 'Show'}
                      </button>
                    </div>

                    {aiExpanded && (
                      <div className="px-4 py-4 space-y-3.5">
                        {aiLoading ? (
                          <div className="space-y-2.5 animate-pulse">
                            <div className="flex items-center gap-2 text-[12.5px] text-[var(--text-muted)]">
                              <Loader2 className="w-3.5 h-3.5 animate-spin shrink-0 text-blue-600 dark:text-[#7ab3ff]" />
                              <span>Generating AI Overview from top results...</span>
                            </div>
                            <div className="h-3.5 w-full rounded bg-[var(--bg-input)]" />
                            <div className="h-3.5 w-11/12 rounded bg-[var(--bg-input)]" />
                            <div className="h-3.5 w-3/4 rounded bg-[var(--bg-input)]" />
                          </div>
                        ) : (
                          <>
                            <div className="space-y-2 text-[14px] text-[var(--text-secondary)] leading-[1.68]">
                              {(aiData?.answer || '')
                                .split(/\n+/)
                                .map((line) => line.trim())
                                .filter(Boolean)
                                .map((line, lineIdx) => {
                                  const isBullet = /^[-*•]\s+/.test(line);
                                  const clean = isBullet ? line.replace(/^[-*•]\s+/, '') : line;
                                  return isBullet ? (
                                    <div key={lineIdx} className="flex items-start gap-2.5 pl-1">
                                      <span className="mt-2 w-1.5 h-1.5 rounded-full bg-blue-600 dark:bg-[#7ab3ff] shrink-0" />
                                      <span>{clean}</span>
                                    </div>
                                  ) : (
                                    <p key={lineIdx}>{clean}</p>
                                  );
                                })}
                            </div>
                            {Array.isArray(aiData?.sources) && aiData.sources.length > 0 && (
                              <div className="pt-3 border-t border-[var(--border-hairline)] flex flex-wrap items-center gap-1.5">
                                {aiData.sources.map((src) => (
                                  <button
                                    key={`${src.url}-${src.index}`}
                                    type="button"
                                    onClick={() => onOpenUrl(src.url)}
                                    title={src.title}
                                    className="inline-flex items-center gap-1.5 h-7 px-2.5 rounded-[7px] bg-[var(--bg-input)] hover:bg-[var(--bg-surface-hover)] border border-[var(--border-hairline)] text-[11.5px] text-[var(--text-secondary)] hover:text-[var(--text-primary)] transition-colors cursor-pointer max-w-[210px]"
                                  >
                                    <span className="font-semibold text-blue-600 dark:text-[#7ab3ff]">{src.index}</span>
                                    <span className="truncate">{src.domain}</span>
                                  </button>
                                ))}
                              </div>
                            )}
                            <p className="text-[11px] text-[var(--text-muted)] pt-0.5">
                              Read-only summary generated automatically for this search query.
                              {aiData?.provider && aiData.provider !== 'unavailable'
                                ? ` · Powered by ${aiData.provider === 'groq' ? 'Groq GPT-OSS 120B' : 'Cloudflare Workers AI'}`
                                : ''}
                            </p>
                          </>
                        )}
                      </div>
                    )}
                  </section>
                )}

                {/* Live Fogser API Results */}
                {apiLoading ? (
                  <div className="space-y-7 py-2">
                    {[0, 1, 2].map((skeleton) => (
                      <div key={skeleton} className="space-y-2 animate-pulse">
                        <div className="h-3 w-44 rounded bg-[var(--bg-surface)]" />
                        <div className="h-5 w-72 max-w-full rounded bg-[var(--bg-surface)]" />
                        <div className="h-3.5 w-full max-w-[540px] rounded bg-[var(--bg-surface)]" />
                        <div className="h-3.5 w-4/5 max-w-[440px] rounded bg-[var(--bg-surface)]" />
                      </div>
                    ))}
                    <div className="flex items-center gap-2 text-[12.5px] text-[var(--text-muted)] pt-1">
                      <Loader2 className="w-3.5 h-3.5 animate-spin" />
                      <span>Fetching results from Fogser Search...</span>
                    </div>
                  </div>
                ) : !onlineStatus.isOnline || onlineStatus.networkChanged ? (
                  <div className="rounded-[12px] border border-[var(--border-hairline)] overflow-hidden">
                    <OfflinePage
                      errorCode={onlineStatus.errorCode}
                      connectionType={onlineStatus.connectionType}
                      targetUrl={searchEndpoint || 'Fogser Search'}
                      onRetry={() => onSearch(buildFogserSearchUrl(query))}
                    />
                  </div>
                ) : apiError ? (
                  <div className="rounded-[10px] bg-[var(--bg-surface)] border border-[var(--border-hairline)] px-4 py-4 flex items-start gap-3">
                    <AlertCircle className="w-4 h-4 text-amber-600 dark:text-amber-400 mt-0.5 shrink-0" />
                    <div className="text-[13px] leading-relaxed">
                      <div className="font-medium text-[var(--text-primary)]">
                        Could not reach Fogser Search API
                      </div>
                      <p className="text-[var(--text-muted)] mt-0.5">
                        {apiError}. Check your connection or try the category tabs above.
                      </p>
                    </div>
                  </div>
                ) : apiResults.length === 0 && localMatchCount === 0 ? (
                  <div className="py-10">
                    <div className="text-[16px] font-medium text-[var(--text-primary)]">
                      No results found for &ldquo;{query}&rdquo;
                    </div>
                    <p className="text-[13.5px] text-[var(--text-muted)] mt-1.5 leading-relaxed">
                      Try fewer or different keywords, or switch to the Images, Videos, News, Maps, or Code tab to search external sources.
                    </p>
                  </div>
                ) : (
                  apiResults.length > 0 && (
                    <div className="space-y-7">
                      {apiResults.map((item, idx) => (
                        <article key={`${item.url}-${idx}`} className="max-w-[650px]">
                          <div className="flex items-center gap-2 mb-1 min-w-0">
                            <span className="w-5 h-5 rounded-full bg-[var(--bg-surface)] border border-[var(--border-hairline)] flex items-center justify-center shrink-0">
                              <Globe className="w-3 h-3 text-[var(--text-muted)]" />
                            </span>
                            <span className="text-[12.5px] text-[var(--text-muted)] truncate">
                              {formatBreadcrumb(item.url, item.domain)}
                            </span>
                            {item.boosted && (
                              <span className="inline-flex items-center gap-1 text-[11px] font-semibold text-emerald-700 dark:text-emerald-400 shrink-0">
                                <ShieldCheck className="w-3.5 h-3.5" />
                                <span>[RHDev Verified]</span>
                              </span>
                            )}
                          </div>
                          <h2 className="leading-[1.35]">
                            <button
                              type="button"
                              onClick={() => onOpenUrl(item.url)}
                              className="text-left text-[18.5px] font-medium text-blue-700 hover:text-blue-800 dark:text-[#7ab3ff] dark:hover:text-[#9cc7ff] hover:underline cursor-pointer"
                            >
                              {item.title}
                            </button>
                          </h2>
                          <p className="text-[13.5px] text-[var(--text-secondary)] mt-1 leading-[1.6] line-clamp-3">
                            {item.description}
                          </p>
                        </article>
                      ))}
                    </div>
                  )
                )}

                {/* Matching Local Browser Items (hidden in standalone web mode) */}
                {!standaloneWeb && localMatchCount > 0 && (
                  <div className={apiResults.length > 0 ? 'pt-6 border-t border-[var(--border-hairline)] space-y-6' : 'space-y-6'}>
                    {apiResults.length > 0 && (
                      <div className="text-[11.5px] font-semibold uppercase tracking-[0.06em] text-[var(--text-muted)]">
                        In your browser
                      </div>
                    )}

                    {pageMatches.map((item) => (
                      <article key={item.url} className="max-w-[650px]">
                        <div className="flex items-center gap-2 mb-1 min-w-0">
                          <span className="w-5 h-5 rounded-full bg-[var(--bg-surface)] border border-[var(--border-hairline)] flex items-center justify-center shrink-0">
                            <Compass className="w-3 h-3 text-[var(--text-muted)]" />
                          </span>
                          <span className="text-[12.5px] text-[var(--text-muted)] truncate font-mono">
                            {item.url}
                          </span>
                        </div>
                        <h2 className="leading-[1.35]">
                          <button
                            type="button"
                            onClick={() => onOpenUrl(item.url)}
                            className="text-left text-[18px] font-medium text-blue-700 hover:text-blue-800 dark:text-[#7ab3ff] dark:hover:text-[#9cc7ff] hover:underline cursor-pointer"
                          >
                            {item.title} — Fogser Browser
                          </button>
                        </h2>
                        <p className="text-[13.5px] text-[var(--text-secondary)] mt-1 leading-[1.6]">
                          {item.description}
                        </p>
                      </article>
                    ))}

                    {shortcutMatches.map((sc) => (
                      <article key={sc.id} className="max-w-[650px]">
                        <div className="flex items-center gap-2 mb-1 min-w-0">
                          <span className="w-5 h-5 rounded-full bg-[var(--bg-surface)] border border-[var(--border-hairline)] flex items-center justify-center shrink-0">
                            <Sparkles className="w-3 h-3 text-[var(--text-muted)]" />
                          </span>
                          <span className="text-[12.5px] text-[var(--text-muted)] truncate">
                            Shortcut › {getDomainLabel(sc.url)}
                          </span>
                        </div>
                        <h2 className="leading-[1.35]">
                          <button
                            type="button"
                            onClick={() => onOpenUrl(sc.url)}
                            className="text-left text-[18px] font-medium text-blue-700 hover:text-blue-800 dark:text-[#7ab3ff] dark:hover:text-[#9cc7ff] hover:underline cursor-pointer"
                          >
                            {sc.name}
                          </button>
                        </h2>
                      </article>
                    ))}

                    {bookmarkMatches.map((bm) => (
                      <article key={bm.id} className="max-w-[650px]">
                        <div className="flex items-center gap-2 mb-1 min-w-0">
                          <span className="w-5 h-5 rounded-full bg-[var(--bg-surface)] border border-[var(--border-hairline)] flex items-center justify-center shrink-0">
                            <Bookmark className="w-3 h-3 text-[var(--text-muted)]" />
                          </span>
                          <span className="text-[12.5px] text-[var(--text-muted)] truncate">
                            Bookmark › {bm.folder} › {getDomainLabel(bm.url)}
                          </span>
                        </div>
                        <h2 className="leading-[1.35]">
                          <button
                            type="button"
                            onClick={() => onOpenUrl(bm.url)}
                            className="text-left text-[18px] font-medium text-blue-700 hover:text-blue-800 dark:text-[#7ab3ff] dark:hover:text-[#9cc7ff] hover:underline cursor-pointer"
                          >
                            {bm.title}
                          </button>
                        </h2>
                      </article>
                    ))}

                    {historyMatches.map((entry) => (
                      <article key={entry.id} className="max-w-[650px]">
                        <div className="flex items-center gap-2 mb-1 min-w-0">
                          <span className="w-5 h-5 rounded-full bg-[var(--bg-surface)] border border-[var(--border-hairline)] flex items-center justify-center shrink-0">
                            <Clock className="w-3 h-3 text-[var(--text-muted)]" />
                          </span>
                          <span className="text-[12.5px] text-[var(--text-muted)] truncate">
                            History › {formatBreadcrumb(entry.url, getDomainLabel(entry.url))}
                          </span>
                        </div>
                        <h2 className="leading-[1.35]">
                          <button
                            type="button"
                            onClick={() => onOpenUrl(entry.url)}
                            className="text-left text-[18px] font-medium text-blue-700 hover:text-blue-800 dark:text-[#7ab3ff] dark:hover:text-[#9cc7ff] hover:underline cursor-pointer"
                          >
                            {entry.title}
                          </button>
                        </h2>
                      </article>
                    ))}

                    {extensionMatches.map((ext) => (
                      <article key={ext.id} className="max-w-[650px]">
                        <div className="flex items-center gap-2 mb-1 min-w-0">
                          <span className="w-5 h-5 rounded-full bg-[var(--bg-surface)] border border-[var(--border-hairline)] flex items-center justify-center shrink-0">
                            <Sparkles className="w-3 h-3 text-[var(--text-muted)]" />
                          </span>
                          <span className="text-[12.5px] text-[var(--text-muted)] truncate">
                            fogser://extensions › {ext.name}
                          </span>
                        </div>
                        <h2 className="leading-[1.35]">
                          <button
                            type="button"
                            onClick={() => onOpenUrl('fogser://extensions')}
                            className="text-left text-[18px] font-medium text-blue-700 hover:text-blue-800 dark:text-[#7ab3ff] dark:hover:text-[#9cc7ff] hover:underline cursor-pointer"
                          >
                            {ext.name}
                          </button>
                        </h2>
                        <p className="text-[13.5px] text-[var(--text-secondary)] mt-1 leading-[1.6]">
                          {ext.description}
                        </p>
                      </article>
                    ))}
                  </div>
                )}

                {/* Fallback quick external search links at bottom when API returns empty or errors */}
                {!apiLoading && apiResults.length === 0 && (
                  <div className="pt-4 border-t border-[var(--border-hairline)]">
                    <div className="text-[12px] font-medium text-[var(--text-muted)] mb-3">
                      Search across the web
                    </div>
                    <div className="flex flex-wrap gap-2">
                      {[
                        { name: 'DuckDuckGo', url: `https://duckduckgo.com/?q=${encodeURIComponent(query.trim())}` },
                        { name: 'Google', url: `https://www.google.com/search?q=${encodeURIComponent(query.trim())}` },
                        { name: 'Bing', url: `https://www.bing.com/search?q=${encodeURIComponent(query.trim())}` },
                        { name: 'Wikipedia', url: `https://en.wikipedia.org/wiki/Special:Search?search=${encodeURIComponent(query.trim())}` },
                      ].map((eng) => (
                        <a
                          key={eng.name}
                          href={eng.url}
                          target="_blank"
                          rel="noopener noreferrer"
                          className="inline-flex items-center gap-1.5 h-8 px-3 rounded-[7px] bg-[var(--bg-surface)] hover:bg-[var(--bg-surface-hover)] border border-[var(--border-hairline)] text-[12.5px] font-medium text-[var(--text-secondary)] hover:text-[var(--text-primary)] transition-colors"
                        >
                          <span>{eng.name}</span>
                          <ExternalLink className="w-3 h-3 text-[var(--text-muted)]" />
                        </a>
                      ))}
                    </div>
                  </div>
                )}
              </div>
            ) : (
              /* Category tab results (Images, Videos, News, Maps, Code) */
              <div className="space-y-6">
                <div className="text-[13px] text-[var(--text-muted)]">
                  Explore <span className="text-[var(--text-primary)] font-medium">{activeTab}</span> results for &ldquo;{query}&rdquo;
                </div>
                {activeTab === 'images' && imagesLoading && apiImages.length === 0 && (
                  <div className="flex items-center gap-2 text-[12.5px] text-[var(--text-muted)] py-2">
                    <Loader2 className="w-3.5 h-3.5 animate-spin" />
                    <span>Loading indexed images...</span>
                  </div>
                )}
                {activeTab === 'images' && apiImages.length > 0 && (
                  <div className="grid grid-cols-2 sm:grid-cols-3 gap-3.5 pb-4 border-b border-[var(--border-hairline)]">
                    {apiImages.map((img, idx) => (
                      <button
                        key={`${img.image_url}-${idx}`}
                        type="button"
                        onClick={() => onOpenUrl(img.page_url)}
                        className="group text-left rounded-[10px] overflow-hidden bg-[var(--bg-surface)] border border-[var(--border-hairline)] hover:border-[var(--border-strong)] transition-colors cursor-pointer"
                      >
                        <div className="aspect-[4/3] bg-[var(--bg-input)] overflow-hidden">
                          <img
                            src={img.image_url}
                            alt={img.alt_text || img.title || img.domain}
                            loading="lazy"
                            className="w-full h-full object-cover group-hover:scale-[1.02] transition-transform"
                          />
                        </div>
                        <div className="p-2.5">
                          <div className="text-[12px] font-medium text-[var(--text-primary)] truncate">
                            {img.title || img.alt_text || img.domain}
                          </div>
                          <div className="text-[11px] text-[var(--text-muted)] truncate mt-0.5">
                            {img.domain}
                          </div>
                        </div>
                      </button>
                    ))}
                  </div>
                )}
                <div className="space-y-6">
                  {categoryLinks.map((link) => (
                    <article key={link.name} className="max-w-[650px]">
                      <div className="flex items-center gap-2 mb-1">
                        <span className="w-5 h-5 rounded-full bg-[var(--bg-surface)] border border-[var(--border-hairline)] flex items-center justify-center shrink-0">
                          <Globe className="w-3 h-3 text-[var(--text-muted)]" />
                        </span>
                        <span className="text-[12.5px] text-[var(--text-muted)] truncate">
                          {link.domain} › search
                        </span>
                      </div>
                      <h2 className="leading-[1.35]">
                        <a
                          href={link.url}
                          target="_blank"
                          rel="noopener noreferrer"
                          className="inline-flex items-center gap-1.5 text-[18px] font-medium text-blue-700 hover:text-blue-800 dark:text-[#7ab3ff] dark:hover:text-[#9cc7ff] hover:underline"
                        >
                          <span>
                            {link.name} — {query}
                          </span>
                          <ExternalLink className="w-3.5 h-3.5 opacity-70 shrink-0" />
                        </a>
                      </h2>
                      <p className="text-[13.5px] text-[var(--text-secondary)] mt-1 leading-[1.6]">
                        {link.note}
                      </p>
                    </article>
                  ))}
                </div>
              </div>
            )}
          </div>

          {/* Right Column: Knowledge Panel / Info Card */}
          <aside className="hidden lg:block sticky top-6">
            {isFogserEntity ? (
              <div className="rounded-[12px] bg-[var(--bg-surface)] border border-[var(--border-hairline)] overflow-hidden">
                <div className="p-5 border-b border-[var(--border-hairline)] flex items-center gap-3.5">
                  <div className="w-11 h-11 rounded-[10px] bg-[var(--bg-input)] border border-[var(--border-hairline)] flex items-center justify-center shrink-0">
                    <FogserLogo className="w-7 h-7" />
                  </div>
                  <div className="min-w-0">
                    <h3 className="text-[17px] font-semibold text-[var(--text-primary)] leading-tight truncate">
                      Fogser Browser
                    </h3>
                    <p className="text-[12.5px] text-[var(--text-muted)] mt-0.5">
                      Web Browser
                    </p>
                  </div>
                </div>

                <div className="p-5 space-y-4">
                  <p className="text-[13px] text-[var(--text-secondary)] leading-[1.6]">
                    A clean, minimalist web browser designed for fast everyday browsing with built-in private search, customizable Light and Dark themes, and low distraction.
                  </p>

                  <dl className="space-y-2.5 pt-3 border-t border-[var(--border-hairline)] text-[12.5px]">
                    <div className="flex items-start gap-3">
                      <dt className="w-28 text-[var(--text-muted)] shrink-0">Latest release</dt>
                      <dd className="text-[var(--text-primary)] font-medium">v1.0.0</dd>
                    </div>
                    <div className="flex items-start gap-3">
                      <dt className="w-28 text-[var(--text-muted)] shrink-0">Search engine</dt>
                      <dd className="text-[var(--text-primary)]">Fogser Search</dd>
                    </div>
                    <div className="flex items-start gap-3">
                      <dt className="w-28 text-[var(--text-muted)] shrink-0">Appearance</dt>
                      <dd className="text-[var(--text-primary)]">Light, Dark &amp; System</dd>
                    </div>
                    <div className="flex items-start gap-3">
                      <dt className="w-28 text-[var(--text-muted)] shrink-0">Privacy</dt>
                      <dd className="text-[var(--text-primary)]">Zero Trackers</dd>
                    </div>
                  </dl>

                  {!standaloneWeb && (
                    <div className="pt-3 border-t border-[var(--border-hairline)] flex items-center gap-2 text-[12.5px]">
                      <button
                        type="button"
                        onClick={() => onOpenUrl('fogser://settings')}
                        className="text-blue-700 hover:text-blue-800 dark:text-[#7ab3ff] dark:hover:text-[#9cc7ff] hover:underline cursor-pointer"
                      >
                        Settings
                      </button>
                      <span className="text-[var(--text-muted)]">·</span>
                      <button
                        type="button"
                        onClick={() => onOpenUrl('fogser://help')}
                        className="text-blue-700 hover:text-blue-800 dark:text-[#7ab3ff] dark:hover:text-[#9cc7ff] hover:underline cursor-pointer"
                      >
                        Help guide
                      </button>
                    </div>
                  )}
                </div>
              </div>
            ) : featuredResult ? (
              <div className="rounded-[12px] bg-[var(--bg-surface)] border border-[var(--border-hairline)] overflow-hidden">
                <div className="p-5 border-b border-[var(--border-hairline)]">
                  <div className="flex items-center gap-2 mb-1.5">
                    <Globe className="w-4 h-4 text-[var(--text-muted)] shrink-0" />
                    <span className="text-[12px] text-[var(--text-muted)] truncate">
                      {featuredResult.domain || getDomainLabel(featuredResult.url)}
                    </span>
                  </div>
                  <h3 className="text-[16.5px] font-semibold text-[var(--text-primary)] leading-snug">
                    {featuredResult.title}
                  </h3>
                  {featuredResult.boosted && (
                    <div className="inline-flex items-center gap-1 text-[11px] font-semibold text-emerald-700 dark:text-emerald-400 mt-2">
                      <ShieldCheck className="w-3.5 h-3.5" />
                      <span>[RHDev Verified]</span>
                    </div>
                  )}
                </div>

                <div className="p-5 space-y-4">
                  <p className="text-[13px] text-[var(--text-secondary)] leading-[1.6]">
                    {featuredResult.description}
                  </p>

                  <dl className="space-y-2 pt-3 border-t border-[var(--border-hairline)] text-[12.5px]">
                    <div className="flex items-start gap-3">
                      <dt className="w-20 text-[var(--text-muted)] shrink-0">Domain</dt>
                      <dd className="text-[var(--text-primary)] truncate">
                        {featuredResult.domain || getDomainLabel(featuredResult.url)}
                      </dd>
                    </div>
                    <div className="flex items-start gap-3">
                      <dt className="w-20 text-[var(--text-muted)] shrink-0">Index</dt>
                      <dd className="text-[var(--text-primary)]">
                        {featuredResult.boosted ? 'Verified result' : 'Fogser Search'}
                      </dd>
                    </div>
                  </dl>

                  <div className="pt-3 border-t border-[var(--border-hairline)]">
                    <button
                      type="button"
                      onClick={() => onOpenUrl(featuredResult.url)}
                      className="inline-flex items-center gap-1.5 text-[12.5px] font-medium text-blue-700 hover:text-blue-800 dark:text-[#7ab3ff] dark:hover:text-[#9cc7ff] hover:underline cursor-pointer"
                    >
                      <span>Open site</span>
                      <ExternalLink className="w-3.5 h-3.5" />
                    </button>
                  </div>
                </div>
              </div>
            ) : null}
          </aside>
        </div>
      </main>
    </div>
  );
}

// =========================================================================
// Locked to https://fogser.aurvezly.biz.id on the worker gateway side.
// Override via VITE_FOGSER_SEARCH_API_URL in .env if your domain changes:
export const FOGSER_SEARCH_API_URL = 'https://fogser-api.verzyx.workers.dev/search';
// =========================================================================
