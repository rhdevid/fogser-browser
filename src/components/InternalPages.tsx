import { FormEvent, useMemo, useRef, useState } from 'react';
import {
  Clock,
  Download,
  FileCode2,
  Folder,
  FolderOpen,
  Globe,
  Pencil,
  Plus,
  Puzzle,
  Search,
  Trash2,
  Upload,
  X,
} from 'lucide-react';
import type {
  BookmarkFolder,
  BookmarkItem,
  DownloadItem,
  ExtensionItem,
  HistoryEntry,
} from '../types/browser';
import { BOOKMARK_FOLDERS, OPTIONAL_EXTENSION_CATALOG } from '../data/defaults';
import { getDomainLabel, getInitialFromLabel } from '../utils/url';
import {
  buildSingleFileHtml,
  STANDALONE_CSS,
  STANDALONE_HTML,
  STANDALONE_JS,
} from '../utils/standaloneSource';
import { getTranslations } from '../utils/i18n';

export { SettingsView } from './SettingsView';

function formatDateGroup(timestamp: number): string {
  const date = new Date(timestamp);
  const now = new Date();
  const startOfToday = new Date(now.getFullYear(), now.getMonth(), now.getDate()).getTime();
  const startOfDay = new Date(date.getFullYear(), date.getMonth(), date.getDate()).getTime();
  const diffDays = Math.round((startOfToday - startOfDay) / 86400000);
  const formatted = date.toLocaleDateString('en-US', {
    weekday: 'short',
    month: 'short',
    day: 'numeric',
  });
  if (diffDays === 0) return `Today - ${formatted}`;
  if (diffDays === 1) return `Yesterday - ${formatted}`;
  return formatted;
}

function formatTime(timestamp: number): string {
  return new Date(timestamp).toLocaleTimeString('en-US', {
    hour: '2-digit',
    minute: '2-digit',
    hour12: true,
  });
}

function groupByDate<T>(items: T[], getTimestamp: (item: T) => number): Array<[string, T[]]> {
  const map = new Map<string, T[]>();
  for (const item of items) {
    const label = formatDateGroup(getTimestamp(item));
    const list = map.get(label) || [];
    list.push(item);
    map.set(label, list);
  }
  return Array.from(map.entries());
}

/* ---------------- History ---------------- */

interface HistoryViewProps {
  history: HistoryEntry[];
  readerTint: boolean;
  language?: string;
  onOpen: (url: string) => void;
  onRemove: (id: string) => void;
  onClearAll: () => void;
}

export function HistoryView({
  history,
  readerTint,
  language = 'English (US)',
  onOpen,
  onRemove,
  onClearAll,
}: HistoryViewProps) {
  const [query, setQuery] = useState('');
  const t = getTranslations(language);

  const filtered = useMemo(() => {
    const q = query.trim().toLowerCase();
    if (!q) return history;
    return history.filter(
      (entry) =>
        entry.title.toLowerCase().includes(q) || entry.url.toLowerCase().includes(q)
    );
  }, [history, query]);

  const groups = useMemo(() => groupByDate(filtered, (e) => e.visitedAt), [filtered]);

  return (
    <div
      className={`flex-1 overflow-y-auto fogser-scroll transition-colors duration-200 ${
        readerTint ? 'bg-[var(--reader-tint-bg)]' : ''
      }`}
    >
      <div className="max-w-[920px] mx-auto px-6 sm:px-10 pt-8 pb-12">
        <div className="flex flex-wrap items-center justify-between gap-4 pb-6 border-b border-[var(--border-hairline)]">
          <h1 className="text-[24px] font-semibold tracking-[-0.02em] text-[var(--text-primary)]">
            {t.pages.historyTitle}
          </h1>
          <div className="flex items-center gap-2.5 w-full sm:w-auto">
            <div className="relative flex-1 sm:w-64">
              <Search className="w-3.5 h-3.5 text-[var(--text-muted)] absolute left-3 top-1/2 -translate-y-1/2 pointer-events-none" />
              <input
                type="text"
                value={query}
                onChange={(e) => setQuery(e.target.value)}
                placeholder={t.pages.searchHistory}
                className="w-full h-9 pl-8 pr-3 rounded-[8px] bg-[var(--bg-input)] border border-[var(--border-hairline)] text-[13px] text-[var(--text-primary)] placeholder:text-[var(--text-muted)] outline-none focus:border-[var(--accent)]"
              />
            </div>
            <button
              type="button"
              onClick={onClearAll}
              disabled={history.length === 0}
              className="h-9 px-3.5 rounded-[8px] border border-red-500/30 bg-red-500/[0.08] hover:bg-red-500/[0.16] disabled:opacity-40 disabled:hover:bg-red-500/[0.08] text-[12px] font-medium text-red-600 dark:text-red-300 transition-colors cursor-pointer disabled:cursor-default whitespace-nowrap shrink-0"
            >
              {t.pages.clearBrowsingData}
            </button>
          </div>
        </div>

        <div className="pt-7">
          {groups.length === 0 ? (
            <div className="rounded-[10px] bg-[var(--bg-surface)] border border-[var(--border-hairline)] py-20 px-6 flex flex-col items-center text-center">
              <Clock className="w-8 h-8 text-[var(--text-muted)] mb-3" strokeWidth={1.5} />
              <div className="text-[14px] font-medium text-[var(--text-secondary)]">
                {query.trim() ? 'No matching history entries' : t.pages.noHistory}
              </div>
              <p className="text-[12.5px] text-[var(--text-muted)] mt-1 max-w-sm">
                {query.trim()
                  ? 'Try searching with a different keyword or URL.'
                  : 'Pages you visit or open in Fogser will be grouped here automatically by date.'}
              </p>
            </div>
          ) : (
            <div className="space-y-7">
              {groups.map(([dateLabel, items]) => (
                <section key={dateLabel}>
                  <h2 className="text-[13px] font-semibold text-[var(--text-secondary)] mb-3">
                    {dateLabel}
                  </h2>
                  <div className="rounded-[10px] bg-[var(--bg-surface)] border border-[var(--border-hairline)] divide-y divide-[var(--border-hairline)] overflow-hidden">
                    {items.map((entry) => (
                      <div
                        key={entry.id}
                        className="group px-4 py-3 flex items-center gap-4 hover:bg-[var(--bg-hover)] transition-colors"
                      >
                        <span className="w-[70px] shrink-0 text-[12px] text-[var(--text-muted)] tabular-nums">
                          {formatTime(entry.visitedAt)}
                        </span>
                        <button
                          type="button"
                          onClick={() => onOpen(entry.url)}
                          className="flex-1 min-w-0 flex items-center gap-3 text-left cursor-pointer"
                        >
                          <span className="w-6 h-6 rounded-md bg-[var(--bg-chip)] text-[var(--text-secondary)] flex items-center justify-center text-[11px] font-semibold shrink-0">
                            <Globe className="w-3.5 h-3.5 text-[var(--text-muted)]" strokeWidth={1.75} />
                          </span>
                          <span className="text-[13.5px] font-medium text-[var(--text-primary)] truncate">
                            {entry.title}
                          </span>
                        </button>
                        <span className="hidden sm:block text-[12px] text-[var(--text-muted)] truncate max-w-[180px] shrink-0">
                          {getDomainLabel(entry.url)}
                        </span>
                        <button
                          type="button"
                          onClick={() => onRemove(entry.id)}
                          aria-label={`Remove ${entry.title}`}
                          className="w-7 h-7 rounded-md text-[var(--text-muted)] hover:text-red-600 dark:hover:text-red-400 hover:bg-[var(--bg-hover)] flex items-center justify-center transition-colors shrink-0 cursor-pointer"
                        >
                          <Trash2 className="w-3.5 h-3.5" />
                        </button>
                      </div>
                    ))}
                  </div>
                </section>
              ))}
            </div>
          )}
        </div>
      </div>
    </div>
  );
}

/* ---------------- Downloads ---------------- */

interface DownloadsViewProps {
  downloads: DownloadItem[];
  readerTint: boolean;
  language?: string;
  onExportHtml: (
    fileName: string,
    content: string,
    mimeType: string,
    exportKey?: DownloadItem['exportKey']
  ) => void;
  onRemove: (id: string) => void;
  onClearAll: () => void;
}

export function DownloadsView({
  downloads,
  readerTint,
  language = 'English (US)',
  onExportHtml,
  onRemove,
  onClearAll,
}: DownloadsViewProps) {
  const [query, setQuery] = useState('');
  const t = getTranslations(language);

  const filtered = useMemo(() => {
    const q = query.trim().toLowerCase();
    if (!q) return downloads;
    return downloads.filter(
      (item) =>
        item.fileName.toLowerCase().includes(q) || item.source.toLowerCase().includes(q)
    );
  }, [downloads, query]);

  const groups = useMemo(() => groupByDate(filtered, (d) => d.downloadedAt), [filtered]);

  const handleRedownload = (item: DownloadItem) => {
    if (item.exportKey === 'single-html' || item.fileName === 'fogser-browser.html') {
      onExportHtml('fogser-browser.html', buildSingleFileHtml(), 'text/html', 'single-html');
    } else if (item.exportKey === 'index-html' || item.fileName === 'index.html') {
      onExportHtml('index.html', STANDALONE_HTML, 'text/html', 'index-html');
    } else if (item.exportKey === 'style-css' || item.fileName === 'style.css') {
      onExportHtml('style.css', STANDALONE_CSS, 'text/css', 'style-css');
    } else if (item.exportKey === 'script-js' || item.fileName === 'script.js') {
      onExportHtml('script.js', STANDALONE_JS, 'application/javascript', 'script-js');
    }
  };

  return (
    <div
      className={`flex-1 overflow-y-auto fogser-scroll transition-colors duration-200 ${
        readerTint ? 'bg-[var(--reader-tint-bg)]' : ''
      }`}
    >
      <div className="max-w-[920px] mx-auto px-6 sm:px-10 pt-8 pb-12">
        <div className="flex flex-wrap items-center justify-between gap-4 pb-6 border-b border-[var(--border-hairline)]">
          <h1 className="text-[24px] font-semibold tracking-[-0.02em] text-[var(--text-primary)]">
            {t.pages.downloadsTitle}
          </h1>
          <div className="flex items-center gap-2.5 w-full sm:w-auto">
            <div className="relative flex-1 sm:w-64">
              <Search className="w-3.5 h-3.5 text-[var(--text-muted)] absolute left-3 top-1/2 -translate-y-1/2 pointer-events-none" />
              <input
                type="text"
                value={query}
                onChange={(e) => setQuery(e.target.value)}
                placeholder={t.pages.searchDownloads}
                className="w-full h-9 pl-8 pr-3 rounded-[8px] bg-[var(--bg-input)] border border-[var(--border-hairline)] text-[13px] text-[var(--text-primary)] placeholder:text-[var(--text-muted)] outline-none focus:border-[var(--accent)]"
              />
            </div>
            <button
              type="button"
              onClick={onClearAll}
              disabled={downloads.length === 0}
              className="h-9 px-3.5 rounded-[8px] bg-[var(--bg-surface)] hover:bg-[var(--bg-surface-hover)] border border-[var(--border-hairline)] disabled:opacity-40 text-[12px] font-medium text-[var(--text-secondary)] transition-colors cursor-pointer disabled:cursor-default whitespace-nowrap shrink-0"
            >
              {t.pages.clearAll}
            </button>
          </div>
        </div>

        <div className="pt-7">
          {groups.length === 0 ? (
            <div className="rounded-[10px] bg-[var(--bg-surface)] border border-[var(--border-hairline)] py-20 px-6 flex flex-col items-center text-center">
              <Download className="w-8 h-8 text-[var(--text-muted)] mb-3" strokeWidth={1.5} />
              <div className="text-[14px] font-medium text-[var(--text-secondary)]">
                {query.trim() ? 'No matching downloads' : t.pages.noDownloads}
              </div>
              <p className="text-[12.5px] text-[var(--text-muted)] mt-1 max-w-sm">
                {query.trim()
                  ? 'Try a different file name.'
                  : 'Files you download from websites will appear here.'}
              </p>
            </div>
          ) : (
            <div className="space-y-7">
              {groups.map(([dateLabel, items]) => (
                <section key={dateLabel}>
                  <h2 className="text-[13px] font-semibold text-[var(--text-secondary)] mb-3">
                    {dateLabel}
                  </h2>
                  <div className="rounded-[10px] bg-[var(--bg-surface)] border border-[var(--border-hairline)] divide-y divide-[var(--border-hairline)] overflow-hidden">
                    {items.map((item) => (
                      <div
                        key={item.id}
                        className="px-5 py-4 flex flex-wrap items-center justify-between gap-4"
                      >
                        <div className="flex items-start gap-3.5 min-w-0 flex-1">
                          <div className="w-8 h-8 rounded-md bg-[var(--bg-chip)] flex items-center justify-center shrink-0 mt-0.5">
                            <FileCode2 className="w-4 h-4 text-[var(--text-muted)]" strokeWidth={1.6} />
                          </div>
                          <div className="min-w-0 flex-1">
                            <div className="text-[13.5px] font-medium text-[var(--text-primary)] truncate">
                              {item.fileName}
                            </div>
                            <div className="text-[12px] text-[var(--text-muted)] mt-0.5 tabular-nums truncate">
                              from {item.source} · {item.size} · {item.status} {formatTime(item.downloadedAt)}
                            </div>
                            {item.status === 'Downloading' && typeof item.progress === 'number' && (
                              <div className="mt-2.5 h-1.5 w-full max-w-md rounded-full bg-[var(--bg-chip)] overflow-hidden">
                                <div
                                  className="h-full bg-[#3b82f6] rounded-full transition-all"
                                  style={{ width: `${Math.max(4, Math.min(100, item.progress))}%` }}
                                />
                              </div>
                            )}
                          </div>
                        </div>

                        <div className="flex items-center gap-2 shrink-0">
                          {item.exportKey && item.exportKey !== 'bookmarks-json' && (
                            <button
                              type="button"
                              onClick={() => handleRedownload(item)}
                              className="h-8 px-3 rounded-[7px] hover:bg-[var(--bg-hover)] text-[12px] font-medium text-[var(--text-secondary)] inline-flex items-center gap-1.5 transition-colors cursor-pointer whitespace-nowrap"
                            >
                              <FolderOpen className="w-3.5 h-3.5" />
                              <span>Download again</span>
                            </button>
                          )}
                          <button
                            type="button"
                            onClick={() => onRemove(item.id)}
                            aria-label={`Remove ${item.fileName}`}
                            className="w-8 h-8 rounded-md text-[var(--text-muted)] hover:text-red-600 dark:hover:text-red-400 hover:bg-[var(--bg-hover)] flex items-center justify-center transition-colors cursor-pointer"
                          >
                            <Trash2 className="w-3.5 h-3.5" />
                          </button>
                        </div>
                      </div>
                    ))}
                  </div>
                </section>
              ))}
            </div>
          )}
        </div>
      </div>
    </div>
  );
}

/* ---------------- Bookmarks ---------------- */

interface BookmarksViewProps {
  bookmarks: BookmarkItem[];
  readerTint: boolean;
  language?: string;
  onOpen: (url: string) => void;
  onAdd: (title: string, url: string, folder: BookmarkFolder) => void;
  onUpdate: (id: string, title: string, url: string, folder: BookmarkFolder) => void;
  onImport: (items: Array<{ title: string; url: string; folder?: BookmarkFolder }>) => void;
  onExport: () => void;
  onRemove: (id: string) => void;
}

export function BookmarksView({
  bookmarks,
  readerTint,
  language = 'English (US)',
  onOpen,
  onAdd,
  onUpdate,
  onImport,
  onExport,
  onRemove,
}: BookmarksViewProps) {
  const [query, setQuery] = useState('');
  const t = getTranslations(language);
  const [activeFolder, setActiveFolder] = useState<'All' | BookmarkFolder>('All');
  const [modalOpen, setModalOpen] = useState(false);
  const [editingId, setEditingId] = useState<string | null>(null);
  const [titleDraft, setTitleDraft] = useState('');
  const [urlDraft, setUrlDraft] = useState('');
  const [folderDraft, setFolderDraft] = useState<BookmarkFolder>('Bookmarks Bar');
  const [importMenuOpen, setImportMenuOpen] = useState(false);
  const fileInputRef = useRef<HTMLInputElement>(null);

  const folderCounts = useMemo(() => {
    const counts: Record<BookmarkFolder, number> = {
      'Bookmarks Bar': 0,
      Development: 0,
      'Design Inspiration': 0,
      'Other Bookmarks': 0,
    };
    for (const bm of bookmarks) {
      counts[bm.folder] = (counts[bm.folder] || 0) + 1;
    }
    return counts;
  }, [bookmarks]);

  const filtered = useMemo(() => {
    const q = query.trim().toLowerCase();
    return bookmarks.filter((bm) => {
      if (activeFolder !== 'All' && bm.folder !== activeFolder) return false;
      if (!q) return true;
      return bm.title.toLowerCase().includes(q) || bm.url.toLowerCase().includes(q);
    });
  }, [activeFolder, bookmarks, query]);

  const openAddModal = () => {
    setEditingId(null);
    setTitleDraft('');
    setUrlDraft('');
    setFolderDraft(activeFolder === 'All' ? 'Bookmarks Bar' : activeFolder);
    setModalOpen(true);
  };

  const openEditModal = (bm: BookmarkItem) => {
    setEditingId(bm.id);
    setTitleDraft(bm.title);
    setUrlDraft(bm.url);
    setFolderDraft(bm.folder);
    setModalOpen(true);
  };

  const handleSubmit = (e: FormEvent) => {
    e.preventDefault();
    if (!titleDraft.trim() || !urlDraft.trim()) return;
    if (editingId) {
      onUpdate(editingId, titleDraft.trim(), urlDraft.trim(), folderDraft);
    } else {
      onAdd(titleDraft.trim(), urlDraft.trim(), folderDraft);
    }
    setModalOpen(false);
  };

  const handleFileImport = (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    if (!file) return;
    const reader = new FileReader();
    reader.onload = () => {
      try {
        const parsed = JSON.parse(String(reader.result));
        if (Array.isArray(parsed)) {
          onImport(parsed);
        }
      } catch {
        // Ignore malformed JSON silently
      }
    };
    reader.readAsText(file);
    e.target.value = '';
  };

  return (
    <div
      className={`flex-1 overflow-y-auto fogser-scroll transition-colors duration-200 ${
        readerTint ? 'bg-[var(--reader-tint-bg)]' : ''
      }`}
    >
      <input
        ref={fileInputRef}
        type="file"
        accept="application/json"
        className="hidden"
        onChange={handleFileImport}
      />
      <div className="max-w-[920px] mx-auto px-6 sm:px-10 pt-8 pb-12">
        {/* Header */}
        <div className="flex flex-wrap items-center justify-between gap-4 pb-6 border-b border-[var(--border-hairline)]">
          <h1 className="text-[24px] font-semibold tracking-[-0.02em] text-[var(--text-primary)]">
            {t.pages.bookmarksTitle}
          </h1>
          <div className="flex flex-wrap items-center gap-2 w-full sm:w-auto">
            <div className="relative flex-1 sm:w-56">
              <Search className="w-3.5 h-3.5 text-[var(--text-muted)] absolute left-3 top-1/2 -translate-y-1/2 pointer-events-none" />
              <input
                type="text"
                value={query}
                onChange={(e) => setQuery(e.target.value)}
                placeholder={t.pages.searchBookmarks}
                className="w-full h-9 pl-8 pr-3 rounded-[8px] bg-[var(--bg-input)] border border-[var(--border-hairline)] text-[13px] text-[var(--text-primary)] placeholder:text-[var(--text-muted)] outline-none focus:border-[var(--accent)]"
              />
            </div>
            <button
              type="button"
              onClick={openAddModal}
              className="h-9 px-3.5 rounded-[8px] bg-[var(--bg-surface)] hover:bg-[var(--bg-surface-hover)] border border-[var(--border-hairline)] text-[12px] font-medium text-[var(--text-primary)] inline-flex items-center gap-1.5 transition-colors cursor-pointer whitespace-nowrap shrink-0"
            >
              <Plus className="w-3.5 h-3.5" />
              <span>{t.pages.addBookmark}</span>
            </button>
            <div className="relative">
              <button
                type="button"
                onClick={() => setImportMenuOpen((v) => !v)}
                className="h-9 px-3.5 rounded-[8px] bg-[var(--bg-surface)] hover:bg-[var(--bg-surface-hover)] border border-[var(--border-hairline)] text-[12px] font-medium text-[var(--text-secondary)] transition-colors cursor-pointer whitespace-nowrap shrink-0"
              >
                {t.pages.importExport}
              </button>
              {importMenuOpen && (
                <div className="absolute right-0 mt-1.5 w-44 rounded-[9px] bg-[var(--bg-elevated)] border border-[var(--border-strong)] p-1 shadow-2xl z-30">
                  <button
                    type="button"
                    onClick={() => {
                      setImportMenuOpen(false);
                      fileInputRef.current?.click();
                    }}
                    className="w-full px-3 py-2 rounded-md text-left text-[12px] text-[var(--text-secondary)] hover:bg-[var(--bg-hover)] flex items-center gap-2 cursor-pointer"
                  >
                    <Upload className="w-3.5 h-3.5 text-[var(--text-muted)]" />
                    <span>Import JSON</span>
                  </button>
                  <button
                    type="button"
                    onClick={() => {
                      setImportMenuOpen(false);
                      onExport();
                    }}
                    className="w-full px-3 py-2 rounded-md text-left text-[12px] text-[var(--text-secondary)] hover:bg-[var(--bg-hover)] flex items-center gap-2 cursor-pointer"
                  >
                    <Download className="w-3.5 h-3.5 text-[var(--text-muted)]" />
                    <span>Export JSON</span>
                  </button>
                </div>
              )}
            </div>
          </div>
        </div>

        {/* 4 Folder Cards */}
        <div className="grid grid-cols-2 lg:grid-cols-4 gap-3 pt-6 pb-5">
          {BOOKMARK_FOLDERS.map((folder) => {
            const isSelected = activeFolder === folder;
            const count = folderCounts[folder];
            return (
              <button
                key={folder}
                type="button"
                onClick={() => setActiveFolder(isSelected ? 'All' : folder)}
                className={`p-3.5 rounded-[10px] border text-left flex items-center gap-3 transition-colors cursor-pointer ${
                  isSelected
                    ? 'bg-[var(--bg-active-tab)] border-[var(--border-strong)]'
                    : 'bg-[var(--bg-surface)] hover:bg-[var(--bg-surface-hover)] border-[var(--border-hairline)]'
                }`}
              >
                <Folder
                  className={`w-5 h-5 shrink-0 ${isSelected ? 'text-[var(--text-primary)]' : 'text-[var(--text-muted)]'}`}
                  strokeWidth={1.6}
                />
                <div className="min-w-0">
                  <div className="text-[13px] font-medium text-[var(--text-primary)] truncate">
                    {folder}
                  </div>
                  <div className="text-[11.5px] text-[var(--text-muted)] tabular-nums mt-0.5">
                    {count} {count === 1 ? 'item' : 'items'}
                  </div>
                </div>
              </button>
            );
          })}
        </div>

        {/* Bookmark Rows */}
        {filtered.length === 0 ? (
          <div className="rounded-[10px] bg-[var(--bg-surface)] border border-[var(--border-hairline)] py-20 px-6 flex flex-col items-center text-center">
            <Folder className="w-8 h-8 text-[var(--text-muted)] mb-3" strokeWidth={1.5} />
            <div className="text-[14px] font-medium text-[var(--text-secondary)]">
              {activeFolder !== 'All'
                ? `No bookmarks in ${activeFolder}`
                : query.trim()
                ? 'No matching bookmarks'
                : 'No bookmarks saved yet'}
            </div>
            <p className="text-[12.5px] text-[var(--text-muted)] mt-1 max-w-sm">
              Click Add Bookmark above or press the star icon in the address bar to save pages here.
            </p>
            {!query.trim() && (
              <button
                type="button"
                onClick={openAddModal}
                className="mt-5 h-9 px-4 rounded-[8px] bg-[var(--bg-control)] hover:bg-[var(--bg-control-hover)] border border-[var(--border-hairline)] text-[12px] font-medium text-[var(--text-primary)] inline-flex items-center gap-1.5 cursor-pointer"
              >
                <Plus className="w-3.5 h-3.5" />
                <span>Add Bookmark</span>
              </button>
            )}
          </div>
        ) : (
          <div className="rounded-[10px] bg-[var(--bg-surface)] border border-[var(--border-hairline)] divide-y divide-[var(--border-hairline)] overflow-hidden">
            {filtered.map((bm) => (
              <div
                key={bm.id}
                className="group px-4 py-3.5 flex items-center justify-between gap-4 hover:bg-[var(--bg-hover)] transition-colors"
              >
                <button
                  type="button"
                  onClick={() => onOpen(bm.url)}
                  className="min-w-0 flex-1 flex items-center gap-3.5 text-left cursor-pointer"
                >
                  <div className="w-8 h-8 rounded-lg bg-[var(--bg-chip)] text-[var(--text-primary)] flex items-center justify-center text-[12px] font-semibold shrink-0">
                    {getInitialFromLabel(bm.title)}
                  </div>
                  <div className="min-w-0">
                    <div className="text-[13.5px] font-medium text-[var(--text-primary)] truncate">
                      {bm.title}
                    </div>
                    <div className="text-[12px] text-[var(--text-muted)] truncate mt-0.5">
                      {getDomainLabel(bm.url)}
                    </div>
                  </div>
                </button>
                <div className="flex items-center gap-2 shrink-0">
                  <span className="hidden sm:inline-flex items-center gap-1.5 px-2.5 py-1 rounded-[6px] bg-[var(--bg-chip)] border border-[var(--border-hairline)] text-[11.5px] text-[var(--text-muted)]">
                    <Folder className="w-3 h-3" />
                    <span>{bm.folder}</span>
                  </span>
                  <button
                    type="button"
                    onClick={() => openEditModal(bm)}
                    aria-label={`Edit ${bm.title}`}
                    className="w-7 h-7 rounded-md text-[var(--text-muted)] hover:text-[var(--text-primary)] hover:bg-[var(--bg-hover)] flex items-center justify-center cursor-pointer"
                  >
                    <Pencil className="w-3.5 h-3.5" />
                  </button>
                  <button
                    type="button"
                    onClick={() => onRemove(bm.id)}
                    aria-label={`Delete ${bm.title}`}
                    className="w-7 h-7 rounded-md text-[var(--text-muted)] hover:text-red-600 dark:hover:text-red-400 hover:bg-[var(--bg-hover)] flex items-center justify-center cursor-pointer"
                  >
                    <Trash2 className="w-3.5 h-3.5" />
                  </button>
                </div>
              </div>
            ))}
          </div>
        )}
      </div>

      {/* Add / Edit Bookmark Modal */}
      {modalOpen && (
        <div
          className="fixed inset-0 z-50 bg-black/60 backdrop-blur-[2px] flex items-center justify-center p-4"
          onClick={(e) => {
            if (e.target === e.currentTarget) setModalOpen(false);
          }}
        >
          <form
            onSubmit={handleSubmit}
            className="w-full max-w-[400px] rounded-[12px] bg-[var(--bg-elevated)] border border-[var(--border-strong)] p-6 shadow-2xl space-y-4"
          >
            <div className="flex items-center justify-between">
              <h2 className="text-[16px] font-semibold text-[var(--text-primary)]">
                {editingId ? 'Edit Bookmark' : 'Add Bookmark'}
              </h2>
              <button
                type="button"
                onClick={() => setModalOpen(false)}
                className="w-8 h-8 rounded-lg text-[var(--text-muted)] hover:text-[var(--text-primary)] hover:bg-[var(--bg-hover)] flex items-center justify-center cursor-pointer"
              >
                <X className="w-4 h-4" />
              </button>
            </div>
            <label className="block">
              <span className="block text-[12px] text-[var(--text-muted)] mb-1.5">Title</span>
              <input
                type="text"
                value={titleDraft}
                onChange={(e) => setTitleDraft(e.target.value)}
                placeholder="GitHub"
                required
                className="w-full h-10 px-3 rounded-[8px] bg-[var(--bg-sidebar)] border border-[var(--border-hairline)] text-[13px] text-[var(--text-primary)] outline-none focus:border-[var(--accent)]"
              />
            </label>
            <label className="block">
              <span className="block text-[12px] text-[var(--text-muted)] mb-1.5">URL</span>
              <input
                type="text"
                value={urlDraft}
                onChange={(e) => setUrlDraft(e.target.value)}
                placeholder="https://github.com"
                required
                className="w-full h-10 px-3 rounded-[8px] bg-[var(--bg-sidebar)] border border-[var(--border-hairline)] text-[13px] text-[var(--text-primary)] outline-none focus:border-[var(--accent)]"
              />
            </label>
            <label className="block">
              <span className="block text-[12px] text-[var(--text-muted)] mb-1.5">Folder</span>
              <select
                value={folderDraft}
                onChange={(e) => setFolderDraft(e.target.value as BookmarkFolder)}
                className="w-full h-10 px-3 rounded-[8px] bg-[var(--bg-sidebar)] border border-[var(--border-hairline)] text-[13px] text-[var(--text-primary)] outline-none"
              >
                {BOOKMARK_FOLDERS.map((folder) => (
                  <option key={folder} value={folder}>
                    {folder}
                  </option>
                ))}
              </select>
            </label>
            <div className="flex items-center justify-end gap-2 pt-2">
              <button
                type="button"
                onClick={() => setModalOpen(false)}
                className="px-4 py-2 rounded-[8px] text-[13px] font-medium text-[var(--text-muted)] hover:text-[var(--text-primary)] hover:bg-[var(--bg-hover)] cursor-pointer"
              >
                Cancel
              </button>
              <button
                type="submit"
                className="px-4 py-2 rounded-[8px] text-[13px] font-semibold bg-[var(--btn-primary-bg)] text-[var(--btn-primary-fg)] hover:bg-[var(--btn-primary-hover)] cursor-pointer"
              >
                Save
              </button>
            </div>
          </form>
        </div>
      )}
    </div>
  );
}

/* ---------------- Extensions ---------------- */

interface ExtensionsViewProps {
  extensions: ExtensionItem[];
  developerMode: boolean;
  readerTint: boolean;
  language?: string;
  onToggleDeveloperMode: (next: boolean) => void;
  onToggle: (id: string) => void;
  onAdd: (ext: Omit<ExtensionItem, 'id' | 'enabled'>) => void;
  onRemove: (id: string) => void;
}

export function ExtensionsView({
  extensions,
  developerMode,
  readerTint,
  language = 'English (US)',
  onToggleDeveloperMode,
  onToggle,
  onAdd,
  onRemove,
}: ExtensionsViewProps) {
  const [query, setQuery] = useState('');
  const t = getTranslations(language);
  const [loadModalOpen, setLoadModalOpen] = useState(false);
  const [detailExt, setDetailExt] = useState<ExtensionItem | null>(null);
  const [nameDraft, setNameDraft] = useState('');
  const [versionDraft, setVersionDraft] = useState('1.0.0');
  const [descDraft, setDescDraft] = useState('');

  const filtered = useMemo(() => {
    const q = query.trim().toLowerCase();
    if (!q) return extensions;
    return extensions.filter(
      (ext) =>
        ext.name.toLowerCase().includes(q) || ext.description.toLowerCase().includes(q)
    );
  }, [extensions, query]);

  const handleLoadCustom = (e: FormEvent) => {
    e.preventDefault();
    if (!nameDraft.trim()) return;
    onAdd({
      name: nameDraft.trim(),
      version: versionDraft.trim() || '1.0.0',
      description: descDraft.trim() || 'Custom unpacked extension added by user.',
      author: 'Local',
    });
    setNameDraft('');
    setVersionDraft('1.0.0');
    setDescDraft('');
    setLoadModalOpen(false);
  };

  return (
    <div
      className={`flex-1 overflow-y-auto fogser-scroll transition-colors duration-200 ${
        readerTint ? 'bg-[var(--reader-tint-bg)]' : ''
      }`}
    >
      <div className="max-w-[920px] mx-auto px-6 sm:px-10 pt-8 pb-12">
        {/* Header */}
        <div className="flex flex-wrap items-center justify-between gap-4 pb-6 border-b border-[var(--border-hairline)]">
          <h1 className="text-[24px] font-semibold tracking-[-0.02em] text-[var(--text-primary)]">
            {t.pages.extensionsTitle}
          </h1>
          <div className="flex flex-wrap items-center gap-3 w-full sm:w-auto">
            <div className="relative flex-1 sm:w-56">
              <Search className="w-3.5 h-3.5 text-[var(--text-muted)] absolute left-3 top-1/2 -translate-y-1/2 pointer-events-none" />
              <input
                type="text"
                value={query}
                onChange={(e) => setQuery(e.target.value)}
                placeholder={t.pages.searchExtensions}
                className="w-full h-9 pl-8 pr-3 rounded-[8px] bg-[var(--bg-input)] border border-[var(--border-hairline)] text-[13px] text-[var(--text-primary)] placeholder:text-[var(--text-muted)] outline-none focus:border-[var(--accent)]"
              />
            </div>
            <button
              type="button"
              onClick={() => setLoadModalOpen(true)}
              className="h-9 px-3.5 rounded-[8px] bg-[var(--bg-surface)] hover:bg-[var(--bg-surface-hover)] border border-[var(--border-hairline)] text-[12px] font-medium text-[var(--text-primary)] transition-colors cursor-pointer whitespace-nowrap shrink-0"
            >
              {t.pages.loadUnpacked}
            </button>
            <label className="inline-flex items-center gap-2 text-[12.5px] text-[var(--text-secondary)] whitespace-nowrap cursor-pointer shrink-0">
              <span>{t.pages.developerMode}</span>
              <button
                type="button"
                role="switch"
                aria-checked={developerMode}
                aria-label="Developer mode"
                onClick={() => onToggleDeveloperMode(!developerMode)}
                className={`relative w-9 h-5 rounded-full transition-colors cursor-pointer ${
                  developerMode ? 'bg-[var(--toggle-on)]' : 'bg-[var(--toggle-off)]'
                }`}
              >
                <span
                  className={`absolute top-0.5 left-0.5 w-4 h-4 rounded-full bg-white transition-transform ${
                    developerMode ? 'translate-x-4' : 'translate-x-0'
                  }`}
                />
              </button>
            </label>
          </div>
        </div>

        {/* Extensions Grid or Empty State */}
        <div className="pt-7">
          {filtered.length === 0 ? (
            <div className="rounded-[10px] bg-[var(--bg-surface)] border border-[var(--border-hairline)] py-20 px-6 flex flex-col items-center text-center">
              <Puzzle className="w-8 h-8 text-[var(--text-muted)] mb-3" strokeWidth={1.5} />
              <div className="text-[14px] font-medium text-[var(--text-secondary)]">
                {query.trim() ? 'No matching extensions' : 'No extensions installed'}
              </div>
              <p className="text-[12.5px] text-[var(--text-muted)] mt-1 max-w-sm">
                Click Load unpacked to add a custom extension or install optional Fogser modules.
              </p>
              {!query.trim() && (
                <button
                  type="button"
                  onClick={() => setLoadModalOpen(true)}
                  className="mt-5 h-9 px-4 rounded-[8px] bg-[var(--bg-control)] hover:bg-[var(--bg-control-hover)] border border-[var(--border-hairline)] text-[12px] font-medium text-[var(--text-primary)] inline-flex items-center gap-1.5 cursor-pointer"
                >
                  <Plus className="w-3.5 h-3.5" />
                  <span>Load unpacked</span>
                </button>
              )}
            </div>
          ) : (
            <div className="grid sm:grid-cols-2 gap-4">
              {filtered.map((ext) => (
                <div
                  key={ext.id}
                  className="rounded-[10px] bg-[var(--bg-surface)] border border-[var(--border-hairline)] p-5 flex flex-col justify-between gap-5"
                >
                  <div className="flex items-start gap-3.5">
                    <div className="w-10 h-10 rounded-[9px] bg-[var(--bg-chip)] text-[var(--text-primary)] flex items-center justify-center text-[15px] font-semibold shrink-0">
                      {getInitialFromLabel(ext.name)}
                    </div>
                    <div className="min-w-0">
                      <div className="text-[13.5px] font-semibold text-[var(--text-primary)] truncate">
                        {ext.name}{' '}
                        <span className="font-normal text-[var(--text-muted)] tabular-nums">
                          · v{ext.version}
                        </span>
                      </div>
                      <p className="text-[12.5px] text-[var(--text-muted)] mt-1 leading-relaxed">
                        {ext.description}
                      </p>
                      {developerMode && (
                        <div className="text-[11px] font-mono text-[var(--text-muted)] mt-1.5">
                          ID: {ext.id}
                        </div>
                      )}
                    </div>
                  </div>

                  <div className="flex items-center justify-between gap-3 pt-1">
                    <div className="flex items-center gap-2">
                      <button
                        type="button"
                        onClick={() => setDetailExt(ext)}
                        className="h-8 px-3 rounded-[7px] bg-[var(--bg-control)] hover:bg-[var(--bg-control-hover)] border border-[var(--border-hairline)] text-[12px] font-medium text-[var(--text-secondary)] transition-colors cursor-pointer"
                      >
                        Details
                      </button>
                      <button
                        type="button"
                        onClick={() => onRemove(ext.id)}
                        className="h-8 px-3 rounded-[7px] bg-[var(--bg-control)] hover:bg-red-500/15 border border-[var(--border-hairline)] hover:border-red-500/30 text-[12px] font-medium text-[var(--text-secondary)] hover:text-red-600 dark:hover:text-red-300 transition-colors cursor-pointer"
                      >
                        Remove
                      </button>
                    </div>
                    <button
                      type="button"
                      role="switch"
                      aria-checked={ext.enabled}
                      aria-label={`Toggle ${ext.name}`}
                      onClick={() => onToggle(ext.id)}
                      className={`relative w-10 h-[22px] rounded-full transition-colors cursor-pointer ${
                        ext.enabled ? 'bg-[var(--toggle-on)]' : 'bg-[var(--toggle-off)]'
                      }`}
                    >
                      <span
                        className={`absolute top-[3px] left-[3px] w-4 h-4 rounded-full bg-white transition-transform ${
                          ext.enabled ? 'translate-x-[18px]' : 'translate-x-0'
                        }`}
                      />
                    </button>
                  </div>
                </div>
              ))}
            </div>
          )}
        </div>
      </div>

      {/* Load Unpacked Modal */}
      {loadModalOpen && (
        <div
          className="fixed inset-0 z-50 bg-black/60 backdrop-blur-[2px] flex items-center justify-center p-4"
          onClick={(e) => {
            if (e.target === e.currentTarget) setLoadModalOpen(false);
          }}
        >
          <div className="w-full max-w-[440px] rounded-[12px] bg-[var(--bg-elevated)] border border-[var(--border-strong)] p-6 shadow-2xl space-y-5">
            <div className="flex items-center justify-between">
              <h2 className="text-[16px] font-semibold text-[var(--text-primary)]">Load Extension</h2>
              <button
                type="button"
                onClick={() => setLoadModalOpen(false)}
                className="w-8 h-8 rounded-lg text-[var(--text-muted)] hover:text-[var(--text-primary)] hover:bg-[var(--bg-hover)] flex items-center justify-center cursor-pointer"
              >
                <X className="w-4 h-4" />
              </button>
            </div>

            <form onSubmit={handleLoadCustom} className="space-y-3">
              <div className="grid grid-cols-[1fr_100px] gap-2.5">
                <label className="block">
                  <span className="block text-[12px] text-[var(--text-muted)] mb-1">Extension name</span>
                  <input
                    type="text"
                    value={nameDraft}
                    onChange={(e) => setNameDraft(e.target.value)}
                    placeholder="My Extension"
                    required
                    className="w-full h-9 px-3 rounded-[7px] bg-[var(--bg-sidebar)] border border-[var(--border-hairline)] text-[13px] text-[var(--text-primary)] outline-none focus:border-[var(--accent)]"
                  />
                </label>
                <label className="block">
                  <span className="block text-[12px] text-[var(--text-muted)] mb-1">Version</span>
                  <input
                    type="text"
                    value={versionDraft}
                    onChange={(e) => setVersionDraft(e.target.value)}
                    placeholder="1.0.0"
                    className="w-full h-9 px-3 rounded-[7px] bg-[var(--bg-sidebar)] border border-[var(--border-hairline)] text-[13px] text-[var(--text-primary)] outline-none focus:border-[var(--accent)]"
                  />
                </label>
              </div>
              <label className="block">
                <span className="block text-[12px] text-[var(--text-muted)] mb-1">Description</span>
                <input
                  type="text"
                  value={descDraft}
                  onChange={(e) => setDescDraft(e.target.value)}
                  placeholder="Short description of what it does"
                  className="w-full h-9 px-3 rounded-[7px] bg-[var(--bg-sidebar)] border border-[var(--border-hairline)] text-[13px] text-[var(--text-primary)] outline-none focus:border-[var(--accent)]"
                />
              </label>
              <button
                type="submit"
                className="w-full h-9 rounded-[8px] bg-[var(--btn-primary-bg)] hover:bg-[var(--btn-primary-hover)] text-[var(--btn-primary-fg)] text-[12.5px] font-semibold transition-colors cursor-pointer"
              >
                Add Extension
              </button>
            </form>

            <div className="pt-3 border-t border-[var(--border-hairline)]">
              <div className="text-[12px] text-[var(--text-muted)] mb-2.5">
                Optional built-in modules
              </div>
              <div className="space-y-1.5">
                {OPTIONAL_EXTENSION_CATALOG.map((item) => {
                  const alreadyInstalled = extensions.some(
                    (e) => e.builtInKey === item.builtInKey
                  );
                  return (
                    <div
                      key={item.builtInKey}
                      className="flex items-center justify-between gap-3 py-1.5"
                    >
                      <div className="min-w-0">
                        <div className="text-[12.5px] font-medium text-[var(--text-secondary)] truncate">
                          {item.name}
                        </div>
                        <div className="text-[11px] text-[var(--text-muted)] truncate">
                          {item.description}
                        </div>
                      </div>
                      <button
                        type="button"
                        disabled={alreadyInstalled}
                        onClick={() => {
                          onAdd(item);
                          setLoadModalOpen(false);
                        }}
                        className="h-7 px-2.5 rounded-[6px] bg-[var(--bg-chip)] hover:bg-[var(--bg-hover)] disabled:opacity-40 text-[11.5px] font-medium text-[var(--text-secondary)] shrink-0 cursor-pointer disabled:cursor-default"
                      >
                        {alreadyInstalled ? 'Added' : 'Add'}
                      </button>
                    </div>
                  );
                })}
              </div>
            </div>
          </div>
        </div>
      )}

      {/* Extension Details Modal */}
      {detailExt && (
        <div
          className="fixed inset-0 z-50 bg-black/60 backdrop-blur-[2px] flex items-center justify-center p-4"
          onClick={(e) => {
            if (e.target === e.currentTarget) setDetailExt(null);
          }}
        >
          <div className="w-full max-w-[380px] rounded-[12px] bg-[var(--bg-elevated)] border border-[var(--border-strong)] p-6 shadow-2xl space-y-4">
            <div className="flex items-center justify-between">
              <h2 className="text-[16px] font-semibold text-[var(--text-primary)]">{detailExt.name}</h2>
              <button
                type="button"
                onClick={() => setDetailExt(null)}
                className="w-8 h-8 rounded-lg text-[var(--text-muted)] hover:text-[var(--text-primary)] hover:bg-[var(--bg-hover)] flex items-center justify-center cursor-pointer"
              >
                <X className="w-4 h-4" />
              </button>
            </div>
            <p className="text-[13px] text-[var(--text-muted)] leading-relaxed">
              {detailExt.description}
            </p>
            <div className="text-[12px] text-[var(--text-muted)] space-y-1 pt-2 border-t border-[var(--border-hairline)] tabular-nums">
              <div>Version: {detailExt.version}</div>
              <div>Author: {detailExt.author}</div>
              <div>Status: {detailExt.enabled ? 'Enabled' : 'Disabled'}</div>
            </div>
            <div className="flex justify-end pt-1">
              <button
                type="button"
                onClick={() => setDetailExt(null)}
                className="px-4 py-2 rounded-[8px] bg-[var(--bg-control)] hover:bg-[var(--bg-control-hover)] text-[12px] font-medium text-[var(--text-primary)] cursor-pointer"
              >
                Close
              </button>
            </div>
          </div>
        </div>
      )}
    </div>
  );
}

export { HelpView } from './HelpView';

