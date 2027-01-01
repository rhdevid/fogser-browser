import { useMemo, useState } from 'react';
import {
  ArrowLeft,
  ArrowRight,
  ChevronDown,
  ExternalLink,
  Search,
} from 'lucide-react';

type DocSectionId =
  | 'overview'
  | 'getting-started'
  | 'fogser-search'
  | 'accounts'
  | 'tabs-split'
  | 'bookmarks-data'
  | 'extensions-settings'
  | 'internal-urls'
  | 'shortcuts'
  | 'troubleshooting';

interface DocNavItem {
  id: DocSectionId;
  label: string;
}

const DOC_NAV: DocNavItem[] = [
  { id: 'overview', label: 'Overview' },
  { id: 'getting-started', label: 'Getting Started' },
  { id: 'fogser-search', label: 'Fogser Search' },
  { id: 'accounts', label: 'Accounts & Sign In' },
  { id: 'tabs-split', label: 'Tabs, Split View & Windows' },
  { id: 'bookmarks-data', label: 'Bookmarks, History & Downloads' },
  { id: 'extensions-settings', label: 'Extensions & Settings' },
  { id: 'internal-urls', label: 'Internal fogser:// URLs' },
  { id: 'shortcuts', label: 'Keyboard Shortcuts' },
  { id: 'troubleshooting', label: 'Troubleshooting & FAQ' },
];

const INTERNAL_URLS: Array<{ route: string; title: string; desc: string }> = [
  { route: 'fogser://newtab', title: 'New Tab', desc: 'Greeting header, live clock, and custom shortcuts grid.' },
  { route: 'fogser://home', title: 'Home', desc: 'Quick link to the same start canvas from the sidebar.' },
  { route: 'fogser://search', title: 'Fogser Search', desc: 'Built-in local index search engine and web handoff hub.' },
  { route: 'fogser://bookmarks', title: 'Bookmarks', desc: 'Saved pages organized into four folders with JSON import/export.' },
  { route: 'fogser://history', title: 'History', desc: 'Date-grouped log of visited pages with instant filtering.' },
  { route: 'fogser://downloads', title: 'Downloads', desc: 'Files downloaded from websites and bookmark backups.' },
  { route: 'fogser://extensions', title: 'Extensions', desc: 'User-loaded extensions, optional modules, and Developer mode.' },
  { route: 'fogser://settings', title: 'Settings', desc: 'Eight-tab configuration center for profile, look, search, and privacy.' },
  { route: 'fogser://help', title: 'Help', desc: 'Documentation, shortcut reference, and troubleshooting.' },
];

const SHORTCUT_LIST: Array<{ action: string; keys: string; detail: string }> = [
  { action: 'Open a new tab', keys: 'Ctrl / Cmd + T', detail: 'Opens a new tab using your default zoom level.' },
  { action: 'Close current tab', keys: 'Ctrl / Cmd + W', detail: 'Closing the final tab resets cleanly to New Tab.' },
  { action: 'Focus address bar', keys: 'Ctrl / Cmd + L', detail: 'Selects the URL so you can type a domain or search query.' },
  { action: 'Toggle Split View', keys: 'Ctrl / Cmd + \\', detail: 'Shows or hides the secondary pane beside your active tab.' },
  { action: 'Close active modal', keys: 'Esc', detail: 'Closes Sign In or Add Shortcut dialogs.' },
];

const FAQS: Array<{ id: string; q: string; a: string }> = [
  {
    id: 'empty-start',
    q: 'Why do History, Downloads, Bookmarks, and Extensions start empty?',
    a: 'Fogser intentionally ships without pre-filled sample items. Entries appear only as you browse, save bookmarks, export files, or load extensions yourself.',
  },
  {
    id: 'iframe-limit',
    q: 'Why do some external websites refuse to display inside the Fogser frame?',
    a: 'Because Fogser currently runs purely on the frontend, websites that send X-Frame-Options or strict CSP headers block embedding inside iframes. Click "Open in browser" on the slim bar above the frame to launch those sites in a native browser tab.',
  },
  {
    id: 'auth-frontend',
    q: 'How do Google, GitHub, and Email sign-in work right now?',
    a: 'In this frontend-only build, sign-in stores your selected profile name, email, and provider locally in your browser using localStorage so you can test the full account experience without needing a backend server.',
  },
  {
    id: 'fogser-search',
    q: 'What does Fogser Search return?',
    a: 'Fogser Search is the default search engine. It immediately searches across your internal pages, shortcuts, bookmarks, history, and extensions locally, and offers one-click handoff links to DuckDuckGo, Google, Bing, Wikipedia, and GitHub for open-web queries.',
  },
  {
    id: 'sidebar-flip',
    q: 'How do I move the vertical tabs sidebar to the right side or go fullscreen?',
    a: 'Open Settings → Appearance and switch Sidebar position to Right. To toggle edge-to-edge fullscreen, turn off Framed window mode or click the square Maximize button in the top-right window bar.',
  },
  {
    id: 'reset-state',
    q: 'How do I reset Fogser back to a clean slate?',
    a: 'Open Settings → About Fogser and click Reset settings to default. You can also clear only History and Downloads from Settings → Privacy & Security → Clear browsing data.',
  },
];

interface HelpViewProps {
  readerTint: boolean;
  onNavigate: (url: string) => void;
  onOpenAuthModal: () => void;
}

export function HelpView({
  readerTint,
  onNavigate,
  onOpenAuthModal,
}: HelpViewProps) {
  const [activeSection, setActiveSection] = useState<DocSectionId>('overview');
  const [query, setQuery] = useState('');
  const [openFaq, setOpenFaq] = useState<string | null>(FAQS[0].id);

  const q = query.trim().toLowerCase();

  const searchHits = useMemo(() => {
    if (!q) return null;
    const corpus: Array<{ section: DocSectionId; title: string; snippet: string }> = [
      { section: 'overview', title: 'Fogser Browser Overview', snippet: 'Minimal dark desktop browser shell running locally on the frontend.' },
      { section: 'getting-started', title: 'Getting Started', snippet: 'Start browsing using the address bar, pin shortcuts to New Tab, sign in locally, and customize Settings.' },
      { section: 'fogser-search', title: 'Fogser Search Engine', snippet: 'Default search engine fogser://search?q=... searches internal pages, bookmarks, shortcuts, history, and hands off to DuckDuckGo, Google, Bing, Wikipedia, GitHub.' },
      { section: 'accounts', title: 'Sign in with Google, GitHub, or Email', snippet: 'Frontend-only local authentication stored in localStorage. Switch accounts or sign out anytime.' },
      { section: 'tabs-split', title: 'Tabs, Split View & New Window', snippet: 'Manage vertical tabs, open two panes side-by-side with Split View, or open a floating mini-window and dock as tab.' },
      { section: 'bookmarks-data', title: 'Bookmarks, History & Downloads', snippet: 'Organize links into Bookmarks Bar, Development, Design Inspiration, and Other Bookmarks. History records websites and searches.' },
      { section: 'extensions-settings', title: 'Extensions & Appearance Settings', snippet: 'Load unpacked extensions, Developer mode, Focus Mode, Quick Notes, Warm Reader Tint, Privacy Shield, sidebar position Left or Right, font size, theme tone.' },
      { section: 'internal-urls', title: 'Internal fogser:// URLs', snippet: 'fogser://newtab fogser://home fogser://search fogser://bookmarks fogser://history fogser://downloads fogser://extensions fogser://settings fogser://help' },
      { section: 'shortcuts', title: 'Keyboard Shortcuts', snippet: 'Ctrl+T new tab, Ctrl+W close tab, Ctrl+L focus address bar, Ctrl+\\ split view, Esc close dialog.' },
      { section: 'troubleshooting', title: 'Troubleshooting & FAQ', snippet: 'Empty lists by default, X-Frame-Options iframe limit, localStorage persistence, reset defaults.' },
    ];
    return corpus.filter(
      (item) =>
        item.title.toLowerCase().includes(q) || item.snippet.toLowerCase().includes(q)
    );
  }, [q]);

  const currentIdx = DOC_NAV.findIndex((item) => item.id === activeSection);
  const prevSection = currentIdx > 0 ? DOC_NAV[currentIdx - 1] : null;
  const nextSection = currentIdx < DOC_NAV.length - 1 ? DOC_NAV[currentIdx + 1] : null;

  const selectSection = (id: DocSectionId) => {
    setQuery('');
    setActiveSection(id);
  };

  return (
    <div
      className={`flex-1 flex flex-col min-h-0 overflow-hidden transition-colors duration-200 ${
        readerTint ? 'bg-[var(--reader-tint-bg)]' : ''
      }`}
    >
      {/* Top Help Bar */}
      <div className="px-6 sm:px-8 py-4 border-b border-[var(--border-hairline)] flex flex-wrap items-center justify-between gap-3 shrink-0 bg-[var(--bg-viewport)]">
        <div className="flex items-baseline gap-3">
          <h1 className="text-[20px] font-semibold tracking-[-0.02em] text-[var(--text-primary)]">
            Help Center
          </h1>
          <span className="text-[12px] text-[var(--text-muted)] hidden sm:inline">
            Fogser Browser Documentation
          </span>
        </div>

        <div className="flex items-center gap-2.5 w-full sm:w-auto">
          <div className="relative flex-1 sm:w-60">
            <Search className="w-3.5 h-3.5 text-[var(--text-muted)] absolute left-3 top-1/2 -translate-y-1/2 pointer-events-none" />
            <input
              type="text"
              value={query}
              onChange={(e) => setQuery(e.target.value)}
              placeholder="Search documentation"
              className="w-full h-8 pl-8 pr-3 rounded-[7px] bg-[var(--bg-input)] border border-[var(--border-hairline)] text-[12.5px] text-[var(--text-primary)] placeholder:text-[var(--text-muted)] outline-none focus:border-[var(--accent)]"
            />
          </div>
        </div>
      </div>

      {/* Mobile horizontal nav */}
      <div className="lg:hidden flex items-center gap-2 overflow-x-auto fogser-scroll px-4 py-2.5 border-b border-[var(--border-hairline)] shrink-0">
        {DOC_NAV.map((item) => (
          <button
            key={item.id}
            type="button"
            onClick={() => selectSection(item.id)}
            className={`px-3 py-1 rounded-[6px] text-[12px] font-medium whitespace-nowrap shrink-0 cursor-pointer ${
              !q && activeSection === item.id
                ? 'bg-[var(--bg-active-tab)] text-[var(--text-primary)]'
                : 'text-[var(--text-muted)] hover:text-[var(--text-secondary)]'
            }`}
          >
            {item.label}
          </button>
        ))}
      </div>

      {/* Two-Column Documentation Body */}
      <div className="flex-1 flex min-h-0 overflow-hidden">
        {/* Left TOC */}
        <nav
          aria-label="Help sections"
          className="hidden lg:flex w-[224px] shrink-0 flex-col border-r border-[var(--border-hairline)] py-6 px-3.5 overflow-y-auto fogser-scroll gap-0.5"
        >
          <div className="px-2.5 pb-2 text-[11px] font-medium text-[var(--text-muted)]">
            Guide
          </div>
          {DOC_NAV.map((item) => {
            const isActive = !q && activeSection === item.id;
            return (
              <button
                key={item.id}
                type="button"
                onClick={() => selectSection(item.id)}
                className={`w-full px-2.5 py-2 rounded-[7px] text-left text-[12.5px] font-medium transition-colors cursor-pointer ${
                  isActive
                    ? 'bg-[var(--bg-chip)] text-[var(--text-primary)]'
                    : 'text-[var(--text-muted)] hover:bg-[var(--bg-hover)] hover:text-[var(--text-secondary)]'
                }`}
              >
                {item.label}
              </button>
            );
          })}
        </nav>

        {/* Main Article Canvas */}
        <article className="flex-1 overflow-y-auto fogser-scroll">
          <div className="max-w-[740px] px-6 sm:px-10 py-8 sm:py-10">
            {searchHits ? (
              <div>
                <h2 className="text-[18px] font-semibold text-[var(--text-primary)] mb-1">
                  Search results
                </h2>
                <p className="text-[12.5px] text-[var(--text-muted)] mb-6 tabular-nums">
                  {searchHits.length} matching {searchHits.length === 1 ? 'section' : 'sections'} for &ldquo;{query}&rdquo;
                </p>
                {searchHits.length === 0 ? (
                  <div className="rounded-[10px] bg-[var(--bg-surface)] border border-[var(--border-hairline)] py-14 text-center text-[13px] text-[var(--text-muted)]">
                    No documentation sections matched your query.
                  </div>
                ) : (
                  <div className="rounded-[10px] bg-[var(--bg-surface)] border border-[var(--border-hairline)] divide-y divide-[var(--border-hairline)] overflow-hidden">
                    {searchHits.map((hit) => (
                      <button
                        key={hit.section}
                        type="button"
                        onClick={() => selectSection(hit.section)}
                        className="w-full px-5 py-4 text-left hover:bg-[var(--bg-hover)] transition-colors cursor-pointer"
                      >
                        <div className="text-[14px] font-medium text-[var(--text-primary)]">
                          {hit.title}
                        </div>
                        <p className="text-[12.5px] text-[var(--text-muted)] mt-1 leading-relaxed">
                          {hit.snippet}
                        </p>
                      </button>
                    ))}
                  </div>
                )}
              </div>
            ) : (
              <>
                {activeSection === 'overview' && (
                  <div className="space-y-7">
                    <div>
                      <h2 className="text-[24px] font-semibold tracking-[-0.02em] text-[var(--text-primary)]">
                        Welcome to Fogser Browser
                      </h2>
                      <p className="text-[14px] text-[var(--text-muted)] leading-relaxed mt-3 max-w-[65ch]">
                        Fogser is a calm, dark-mode desktop browser shell built around vertical tabs,
                        a unified omnibox powered by Fogser Search, Split View multitasking, and local-first
                        controls for bookmarks, history, downloads, and extensions.
                      </p>
                    </div>

                    <div className="grid sm:grid-cols-3 gap-3">
                      <button
                        type="button"
                        onClick={() => selectSection('getting-started')}
                        className="p-4 rounded-[10px] bg-[var(--bg-surface)] hover:bg-[var(--bg-surface-hover)] border border-[var(--border-hairline)] text-left transition-colors cursor-pointer"
                      >
                        <div className="text-[13.5px] font-semibold text-[var(--text-primary)]">
                          Quick Start
                        </div>
                        <p className="text-[12px] text-[var(--text-muted)] mt-1 leading-relaxed">
                          Learn the core controls and address bar in two minutes.
                        </p>
                      </button>
                      <button
                        type="button"
                        onClick={() => selectSection('fogser-search')}
                        className="p-4 rounded-[10px] bg-[var(--bg-surface)] hover:bg-[var(--bg-surface-hover)] border border-[var(--border-hairline)] text-left transition-colors cursor-pointer"
                      >
                        <div className="text-[13.5px] font-semibold text-[var(--text-primary)]">
                          Fogser Search
                        </div>
                        <p className="text-[12px] text-[var(--text-muted)] mt-1 leading-relaxed">
                          Search pages, bookmarks, history, and the open web.
                        </p>
                      </button>
                      <button
                        type="button"
                        onClick={() => selectSection('shortcuts')}
                        className="p-4 rounded-[10px] bg-[var(--bg-surface)] hover:bg-[var(--bg-surface-hover)] border border-[var(--border-hairline)] text-left transition-colors cursor-pointer"
                      >
                        <div className="text-[13.5px] font-semibold text-[var(--text-primary)]">
                          Shortcuts
                        </div>
                        <p className="text-[12px] text-[var(--text-muted)] mt-1 leading-relaxed">
                          Navigate faster with built-in keyboard bindings.
                        </p>
                      </button>
                    </div>

                    <div className="rounded-[10px] bg-[var(--bg-surface)] border border-[var(--border-hairline)] p-5">
                      <div className="text-[13.5px] font-semibold text-[var(--text-primary)] mb-2">
                        Frontend-only browser architecture
                      </div>
                      <p className="text-[13px] text-[var(--text-muted)] leading-relaxed">
                        Everything in this build runs directly in your browser without a backend server.
                        Your tabs, shortcuts, bookmarks, browsing history, downloads, installed
                        extensions, settings, and signed-in account profile persist automatically inside
                        localStorage.
                      </p>
                    </div>
                  </div>
                )}

                {activeSection === 'getting-started' && (
                  <div className="space-y-6">
                    <div>
                      <h2 className="text-[22px] font-semibold tracking-[-0.02em] text-[var(--text-primary)]">
                        Getting Started
                      </h2>
                      <p className="text-[13.5px] text-[var(--text-muted)] leading-relaxed mt-2">
                        Follow these four steps to set up Fogser for everyday browsing.
                      </p>
                    </div>

                    <ol className="space-y-4">
                      {[
                        {
                          title: '01. Browse or search from the address bar',
                          body: 'Press Ctrl/Cmd + L to jump straight into the omnibox. Type any domain (such as wikipedia.org) to open it directly, or type normal keywords to search with Fogser Search.',
                        },
                        {
                          title: '02. Pin shortcuts to your New Tab screen',
                          body: 'Open fogser://newtab and click + Add Shortcut to save favorite sites right beneath the clock greeting. Hover over any saved tile to remove it.',
                        },
                        {
                          title: '03. Sign in to personalize your profile',
                          body: 'Click the profile avatar in the top-right corner (or open Settings → Profile) to sign in locally using Google, GitHub, or your email and password.',
                        },
                        {
                          title: '04. Tune layout and appearance',
                          body: 'Visit Settings → Appearance to flip the sidebar between Left and Right, show the Bookmarks Bar, hide the Home button, adjust default page zoom, or switch surface shade.',
                        },
                      ].map((step) => (
                        <li
                          key={step.title}
                          className="rounded-[10px] bg-[var(--bg-surface)] border border-[var(--border-hairline)] p-5"
                        >
                          <div className="text-[14px] font-semibold text-[var(--text-primary)]">
                            {step.title}
                          </div>
                          <p className="text-[13px] text-[var(--text-muted)] leading-relaxed mt-1.5">
                            {step.body}
                          </p>
                        </li>
                      ))}
                    </ol>
                  </div>
                )}

                {activeSection === 'fogser-search' && (
                  <div className="space-y-6">
                    <div>
                      <h2 className="text-[22px] font-semibold tracking-[-0.02em] text-[var(--text-primary)]">
                        Fogser Search
                      </h2>
                      <p className="text-[13.5px] text-[var(--text-muted)] leading-relaxed mt-2">
                        Fogser Search is the default built-in search engine for the address bar.
                        Instead of immediately leaving the browser, typing a query navigates to{' '}
                        <code className="font-mono text-[12px] text-[var(--text-secondary)] bg-[var(--bg-chip)] px-1.5 py-0.5 rounded">
                          fogser://search?q=...
                        </code>
                        .
                      </p>
                    </div>

                    <div className="rounded-[10px] bg-[var(--bg-surface)] border border-[var(--border-hairline)] divide-y divide-[var(--border-hairline)]">
                      <div className="p-5">
                        <div className="text-[13.5px] font-semibold text-[var(--text-primary)]">
                          Local instant indexing
                        </div>
                        <p className="text-[13px] text-[var(--text-muted)] mt-1 leading-relaxed">
                          Searches across internal Fogser pages, pinned shortcuts, saved bookmarks,
                          browsing history, and installed extensions with zero latency.
                        </p>
                      </div>
                      <div className="p-5">
                        <div className="text-[13.5px] font-semibold text-[var(--text-primary)]">
                          Open web search handoff
                        </div>
                        <p className="text-[13px] text-[var(--text-muted)] mt-1 leading-relaxed">
                          Every search query includes direct links to run the same query on DuckDuckGo,
                          Google, Bing, Wikipedia, or GitHub.
                        </p>
                      </div>
                      <div className="p-5">
                        <div className="text-[13.5px] font-semibold text-[var(--text-primary)]">
                          Switch default engine anytime
                        </div>
                        <p className="text-[13px] text-[var(--text-muted)] mt-1 leading-relaxed">
                          Prefer DuckDuckGo, Google, or Bing directly from the omnibox? Change
                          Default search engine inside Settings → Search Engine.
                        </p>
                      </div>
                    </div>

                    <div className="flex flex-wrap items-center gap-2.5">
                      <button
                        type="button"
                        onClick={() => onNavigate('fogser://search')}
                        className="h-9 px-4 rounded-[8px] bg-[var(--btn-primary-bg)] hover:bg-[var(--btn-primary-hover)] text-[var(--btn-primary-fg)] text-[12.5px] font-semibold transition-colors cursor-pointer"
                      >
                        Open Fogser Search
                      </button>
                      <button
                        type="button"
                        onClick={() => onNavigate('fogser://search?q=settings')}
                        className="h-9 px-4 rounded-[8px] bg-[var(--bg-surface)] hover:bg-[var(--bg-surface-hover)] border border-[var(--border-hairline)] text-[12.5px] font-medium text-[var(--text-secondary)] inline-flex items-center gap-1.5 cursor-pointer"
                      >
                        <span>Try sample query</span>
                        <ExternalLink className="w-3.5 h-3.5" />
                      </button>
                    </div>
                  </div>
                )}

                {activeSection === 'accounts' && (
                  <div className="space-y-6">
                    <div>
                      <h2 className="text-[22px] font-semibold tracking-[-0.02em] text-[var(--text-primary)]">
                        Accounts &amp; Sign In
                      </h2>
                      <p className="text-[13.5px] text-[var(--text-muted)] leading-relaxed mt-2">
                        Fogser supports three frontend-only sign-in methods so your greeting, profile
                        card, and email label reflect your chosen account.
                      </p>
                    </div>

                    <div className="rounded-[10px] bg-[var(--bg-surface)] border border-[var(--border-hairline)] divide-y divide-[var(--border-hairline)]">
                      <div className="p-5">
                        <div className="text-[13.5px] font-semibold text-[var(--text-primary)]">
                          Continue with Google
                        </div>
                        <p className="text-[13px] text-[var(--text-muted)] mt-1 leading-relaxed">
                          Link a Google display name and email locally inside the Sign In modal.
                        </p>
                      </div>
                      <div className="p-5">
                        <div className="text-[13.5px] font-semibold text-[var(--text-primary)]">
                          Continue with GitHub
                        </div>
                        <p className="text-[13px] text-[var(--text-muted)] mt-1 leading-relaxed">
                          Link a GitHub username or full name alongside your email address.
                        </p>
                      </div>
                      <div className="p-5">
                        <div className="text-[13.5px] font-semibold text-[var(--text-primary)]">
                          Manual Email &amp; Password
                        </div>
                        <p className="text-[13px] text-[var(--text-muted)] mt-1 leading-relaxed">
                          Switch between Sign in and Create account using a standard email and password
                          form. No credentials leave your browser in this frontend build.
                        </p>
                      </div>
                    </div>

                    <button
                      type="button"
                      onClick={onOpenAuthModal}
                      className="h-9 px-4 rounded-[8px] bg-[var(--btn-primary-bg)] hover:bg-[var(--btn-primary-hover)] text-[var(--btn-primary-fg)] text-[12.5px] font-semibold transition-colors cursor-pointer"
                    >
                      Open Sign In dialog
                    </button>
                  </div>
                )}

                {activeSection === 'tabs-split' && (
                  <div className="space-y-6">
                    <div>
                      <h2 className="text-[22px] font-semibold tracking-[-0.02em] text-[var(--text-primary)]">
                        Tabs, Split View &amp; Windows
                      </h2>
                      <p className="text-[13.5px] text-[var(--text-muted)] leading-relaxed mt-2">
                        Manage multitasking cleanly inside a single calm workspace.
                      </p>
                    </div>

                    <div className="rounded-[10px] bg-[var(--bg-surface)] border border-[var(--border-hairline)] divide-y divide-[var(--border-hairline)]">
                      <div className="p-5">
                        <div className="text-[13.5px] font-semibold text-[var(--text-primary)]">
                          Vertical Sidebar Tabs
                        </div>
                        <p className="text-[13px] text-[var(--text-muted)] mt-1 leading-relaxed">
                          Each open tab keeps its own independent URL history stack (Back/Forward),
                          zoom level, and reload counter. Click + New Tab or press Ctrl/Cmd + T to add one.
                        </p>
                      </div>
                      <div className="p-5">
                        <div className="text-[13.5px] font-semibold text-[var(--text-primary)]">
                          Side-by-Side Split View
                        </div>
                        <p className="text-[13px] text-[var(--text-muted)] mt-1 leading-relaxed">
                          Press Split View in the top bar (or Ctrl/Cmd + \) to view two pages at once—for
                          example, keep Bookmarks or History open beside your main browsing tab.
                        </p>
                      </div>
                      <div className="p-5">
                        <div className="text-[13.5px] font-semibold text-[var(--text-primary)]">
                          Floating New Window
                        </div>
                        <p className="text-[13px] text-[var(--text-muted)] mt-1 leading-relaxed">
                          Click New Window to detach the active view into a floating mini-window inside
                          Fogser. Click Dock as Tab to move it straight into your sidebar.
                        </p>
                      </div>
                    </div>
                  </div>
                )}

                {activeSection === 'bookmarks-data' && (
                  <div className="space-y-6">
                    <div>
                      <h2 className="text-[22px] font-semibold tracking-[-0.02em] text-[var(--text-primary)]">
                        Bookmarks, History &amp; Downloads
                      </h2>
                      <p className="text-[13.5px] text-[var(--text-muted)] leading-relaxed mt-2">
                        All personal browser lists start empty and fill only with your own actions.
                      </p>
                    </div>

                    <div className="rounded-[10px] bg-[var(--bg-surface)] border border-[var(--border-hairline)] divide-y divide-[var(--border-hairline)]">
                      <div className="p-5">
                        <div className="text-[13.5px] font-semibold text-[var(--text-primary)]">
                          Bookmarks (4 Folders)
                        </div>
                        <p className="text-[13px] text-[var(--text-muted)] mt-1 leading-relaxed">
                          Organize links across Bookmarks Bar, Development, Design Inspiration, and Other
                          Bookmarks. Click any folder card to filter, edit rows via the pencil icon, or
                          back up and restore everything with Import / Export JSON.
                        </p>
                      </div>
                      <div className="p-5">
                        <div className="text-[13.5px] font-semibold text-[var(--text-primary)]">
                          History
                        </div>
                        <p className="text-[13px] text-[var(--text-muted)] mt-1 leading-relaxed">
                          Pages you visit are recorded automatically and grouped by day. Filter using
                          the top search bar, remove individual entries, or press Clear browsing data.
                        </p>
                      </div>
                      <div className="p-5">
                        <div className="text-[13.5px] font-semibold text-[var(--text-primary)]">
                          Downloads
                        </div>
                        <p className="text-[13px] text-[var(--text-muted)] mt-1 leading-relaxed">
                          Files downloaded from websites or bookmark JSON backups are listed inside
                          Downloads so you can manage them anytime.
                        </p>
                      </div>
                    </div>
                  </div>
                )}

                {activeSection === 'extensions-settings' && (
                  <div className="space-y-6">
                    <div>
                      <h2 className="text-[22px] font-semibold tracking-[-0.02em] text-[var(--text-primary)]">
                        Extensions &amp; Settings
                      </h2>
                      <p className="text-[13.5px] text-[var(--text-muted)] leading-relaxed mt-2">
                        Extend Fogser with optional modules and fine-tune every detail across 8 tabs.
                      </p>
                    </div>

                    <div className="rounded-[10px] bg-[var(--bg-surface)] border border-[var(--border-hairline)] divide-y divide-[var(--border-hairline)]">
                      <div className="p-5">
                        <div className="text-[13.5px] font-semibold text-[var(--text-primary)]">
                          Loading extensions &amp; Developer mode
                        </div>
                        <p className="text-[13px] text-[var(--text-muted)] mt-1 leading-relaxed">
                          Click Load unpacked inside fogser://extensions to register a custom extension
                          entry or add built-in modules: Focus Mode, Quick Notes, Warm Reader Tint, and
                          Privacy Shield. Toggle Developer mode to reveal extension IDs.
                        </p>
                      </div>
                      <div className="p-5">
                        <div className="text-[13.5px] font-semibold text-[var(--text-primary)]">
                          Eight Settings categories
                        </div>
                        <p className="text-[13px] text-[var(--text-muted)] mt-1 leading-relaxed">
                          Configure Profile, General, Appearance (theme shade, font size, zoom, Home
                          button, Bookmarks Bar, Left/Right sidebar), Search Engine, Privacy &amp;
                          Security (HTTPS-Only Mode, cookie blocking, Do Not Track), Downloads, System
                          &amp; Performance, and About Fogser.
                        </p>
                      </div>
                    </div>
                  </div>
                )}

                {activeSection === 'internal-urls' && (
                  <div className="space-y-5">
                    <div>
                      <h2 className="text-[22px] font-semibold tracking-[-0.02em] text-[var(--text-primary)]">
                        Internal fogser:// URLs
                      </h2>
                      <p className="text-[13.5px] text-[var(--text-muted)] leading-relaxed mt-2">
                        Type any of these directly into the address bar or click Open below.
                      </p>
                    </div>

                    <div className="rounded-[10px] bg-[var(--bg-surface)] border border-[var(--border-hairline)] divide-y divide-[var(--border-hairline)] overflow-hidden">
                      {INTERNAL_URLS.map((item) => (
                        <div
                          key={item.route}
                          className="px-4 py-3.5 flex flex-wrap items-center justify-between gap-3 hover:bg-[var(--bg-hover)]"
                        >
                          <div className="min-w-0 flex-1">
                            <div className="flex flex-wrap items-center gap-2">
                              <span className="text-[13.5px] font-medium text-[var(--text-primary)]">
                                {item.title}
                              </span>
                              <code className="text-[12px] font-mono text-[var(--text-muted)]">
                                {item.route}
                              </code>
                            </div>
                            <p className="text-[12px] text-[var(--text-muted)] mt-0.5">{item.desc}</p>
                          </div>
                          <button
                            type="button"
                            onClick={() => onNavigate(item.route)}
                            className="h-7 px-3 rounded-[6px] bg-[var(--bg-chip)] hover:bg-[var(--bg-hover)] text-[12px] font-medium text-[var(--text-secondary)] cursor-pointer whitespace-nowrap"
                          >
                            Open
                          </button>
                        </div>
                      ))}
                    </div>
                  </div>
                )}

                {activeSection === 'shortcuts' && (
                  <div className="space-y-5">
                    <div>
                      <h2 className="text-[22px] font-semibold tracking-[-0.02em] text-[var(--text-primary)]">
                        Keyboard Shortcuts
                      </h2>
                      <p className="text-[13.5px] text-[var(--text-muted)] leading-relaxed mt-2">
                        Works on Windows, Linux (Ctrl), and macOS (Cmd).
                      </p>
                    </div>

                    <div className="rounded-[10px] bg-[var(--bg-surface)] border border-[var(--border-hairline)] divide-y divide-[var(--border-hairline)]">
                      {SHORTCUT_LIST.map((s) => (
                        <div
                          key={s.keys}
                          className="px-5 py-3.5 flex flex-wrap items-center justify-between gap-3"
                        >
                          <div className="min-w-0 flex-1">
                            <div className="text-[13.5px] font-medium text-[var(--text-primary)]">
                              {s.action}
                            </div>
                            <div className="text-[12px] text-[var(--text-muted)] mt-0.5">{s.detail}</div>
                          </div>
                          <kbd className="font-mono text-[12px] text-[var(--text-secondary)] bg-[var(--bg-input)] border border-[var(--border-hairline)] px-2.5 py-1 rounded-[6px] shrink-0">
                            {s.keys}
                          </kbd>
                        </div>
                      ))}
                    </div>
                  </div>
                )}

                {activeSection === 'troubleshooting' && (
                  <div className="space-y-5">
                    <div>
                      <h2 className="text-[22px] font-semibold tracking-[-0.02em] text-[var(--text-primary)]">
                        Troubleshooting &amp; FAQ
                      </h2>
                      <p className="text-[13.5px] text-[var(--text-muted)] leading-relaxed mt-2">
                        Common questions about how this frontend browser shell behaves.
                      </p>
                    </div>

                    <div className="rounded-[10px] bg-[var(--bg-surface)] border border-[var(--border-hairline)] divide-y divide-[var(--border-hairline)] overflow-hidden">
                      {FAQS.map((faq) => {
                        const isOpen = openFaq === faq.id;
                        return (
                          <div key={faq.id}>
                            <button
                              type="button"
                              onClick={() => setOpenFaq(isOpen ? null : faq.id)}
                              aria-expanded={isOpen}
                              className="w-full px-5 py-4 flex items-center justify-between gap-4 text-left hover:bg-[var(--bg-hover)] transition-colors cursor-pointer"
                            >
                              <span className="text-[13.5px] font-medium text-[var(--text-primary)]">
                                {faq.q}
                              </span>
                              <ChevronDown
                                className={`w-4 h-4 text-[var(--text-muted)] shrink-0 transition-transform duration-150 ${
                                  isOpen ? 'rotate-180 text-[var(--text-primary)]' : ''
                                }`}
                              />
                            </button>
                            {isOpen && (
                              <div className="px-5 pb-4 text-[13px] text-[var(--text-muted)] leading-relaxed">
                                {faq.a}
                              </div>
                            )}
                          </div>
                        );
                      })}
                    </div>
                  </div>
                )}

                {/* Previous / Next navigation footer */}
                <div className="mt-12 pt-6 border-t border-[var(--border-hairline)] flex items-center justify-between gap-4">
                  {prevSection ? (
                    <button
                      type="button"
                      onClick={() => selectSection(prevSection.id)}
                      className="inline-flex items-center gap-2 text-[12.5px] font-medium text-[var(--text-muted)] hover:text-[var(--text-primary)] transition-colors cursor-pointer"
                    >
                      <ArrowLeft className="w-3.5 h-3.5" />
                      <span>{prevSection.label}</span>
                    </button>
                  ) : (
                    <span />
                  )}
                  {nextSection && (
                    <button
                      type="button"
                      onClick={() => selectSection(nextSection.id)}
                      className="inline-flex items-center gap-2 text-[12.5px] font-medium text-[var(--text-muted)] hover:text-[var(--text-primary)] transition-colors cursor-pointer"
                    >
                      <span>{nextSection.label}</span>
                      <ArrowRight className="w-3.5 h-3.5" />
                    </button>
                  )}
                </div>
              </>
            )}
          </div>
        </article>
      </div>
    </div>
  );
}
