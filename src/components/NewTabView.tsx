import { FormEvent, useEffect, useState } from 'react';
import { Plus, Search, Trash2 } from 'lucide-react';
import type { ShortcutItem } from '../types/browser';
import { getDomainLabel, getInitialFromLabel } from '../utils/url';
import { getTranslations } from '../utils/i18n';

interface NewTabViewProps {
  userName: string;
  shortcuts: ShortcutItem[];
  showKeyboardHint: boolean;
  focusMode: boolean;
  readerTint: boolean;
  language?: string;
  onSearch: (queryOrUrl: string) => void;
  onOpenShortcut: (url: string) => void;
  onAddShortcutClick: () => void;
  onRemoveShortcut: (id: string) => void;
}

function formatClock(now: Date): string {
  const time = now.toLocaleTimeString('en-US', {
    hour: '2-digit',
    minute: '2-digit',
    hour12: true,
  });
  const date = now.toLocaleDateString('en-US', {
    weekday: 'short',
    month: 'short',
    day: 'numeric',
  });
  return `${time} · ${date}`;
}

export function NewTabView({
  userName,
  shortcuts,
  showKeyboardHint,
  focusMode,
  readerTint,
  language = 'English (US)',
  onSearch,
  onOpenShortcut,
  onAddShortcutClick,
  onRemoveShortcut,
}: NewTabViewProps) {
  const [clockText, setClockText] = useState(() => formatClock(new Date()));
  const [searchDraft, setSearchDraft] = useState('');
  const t = getTranslations(language);

  useEffect(() => {
    const id = window.setInterval(() => {
      setClockText(formatClock(new Date()));
    }, 15000);
    return () => window.clearInterval(id);
  }, []);

  const handleSubmit = (e: FormEvent) => {
    e.preventDefault();
    const trimmed = searchDraft.trim();
    if (!trimmed) return;
    onSearch(trimmed);
  };

  return (
    <div
      className={`relative flex-1 flex flex-col items-center justify-center px-6 py-12 select-none transition-colors duration-200 ${
        readerTint ? 'bg-[var(--reader-tint-bg)]' : ''
      }`}
    >
      <div className="flex flex-col items-center justify-center gap-8 w-full max-w-4xl -mt-4">
        <div className="text-center">
          <h1 className="text-[28px] sm:text-[32px] font-semibold tracking-[-0.025em] text-[var(--text-primary)] text-balance leading-tight">
            {t.newTab.welcomeBack}, {userName.trim() || 'Alex'}
          </h1>
          <p className="mt-2 text-[13px] font-medium text-[var(--text-muted)] tabular-nums tracking-[0.01em]">
            {clockText}
          </p>
        </div>

        <form
          onSubmit={handleSubmit}
          className="w-full max-w-[540px] h-11 px-3.5 rounded-[10px] bg-[var(--bg-input)] border border-[var(--border-hairline)] focus-within:border-[var(--accent)] flex items-center gap-2.5 transition-colors shadow-sm"
        >
          <Search className="w-4 h-4 text-[var(--text-muted)] shrink-0" strokeWidth={1.75} />
          <input
            type="text"
            value={searchDraft}
            onChange={(e) => setSearchDraft(e.target.value)}
            placeholder={t.newTab.searchPlaceholder}
            aria-label={t.newTab.searchPlaceholder}
            autoComplete="off"
            className="flex-1 min-w-0 bg-transparent border-0 outline-none text-[13.5px] text-[var(--text-primary)] placeholder:text-[var(--text-muted)]"
          />
          <button
            type="submit"
            className="h-7 px-3 rounded-[6px] bg-[var(--btn-primary-bg)] hover:bg-[var(--btn-primary-hover)] text-[var(--btn-primary-fg)] text-[12px] font-semibold transition-colors cursor-pointer shrink-0"
          >
            {t.newTab.searchButton}
          </button>
        </form>

        {!focusMode && (
          <div className="flex flex-wrap items-center justify-center gap-4 w-full pt-1">
            {shortcuts.map((shortcut) => (
              <div
                key={shortcut.id}
                className="group relative w-[212px] h-[126px]"
              >
                <button
                  type="button"
                  onClick={() => onOpenShortcut(shortcut.url)}
                  className="w-full h-full rounded-[12px] bg-[var(--bg-surface)] hover:bg-[var(--bg-surface-hover)] border border-[var(--border-hairline)] hover:border-[var(--border-strong)] flex flex-col items-center justify-center gap-2.5 px-4 transition-colors duration-150 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[var(--accent)] cursor-pointer"
                >
                  <div className="w-9 h-9 rounded-lg bg-[var(--bg-chip)] text-[var(--text-primary)] flex items-center justify-center text-sm font-semibold">
                    {getInitialFromLabel(shortcut.name)}
                  </div>
                  <div className="w-full text-center">
                    <div className="text-[13px] font-medium text-[var(--text-primary)] truncate">
                      {shortcut.name}
                    </div>
                    <div className="text-[11px] text-[var(--text-muted)] truncate mt-0.5">
                      {getDomainLabel(shortcut.url)}
                    </div>
                  </div>
                </button>
                <button
                  type="button"
                  onClick={() => onRemoveShortcut(shortcut.id)}
                  aria-label={`Remove ${shortcut.name}`}
                  className="absolute top-2 right-2 w-7 h-7 rounded-md bg-[var(--bg-chip)] text-[var(--text-muted)] hover:text-[var(--text-primary)] hover:bg-[var(--bg-hover)] flex items-center justify-center opacity-0 group-hover:opacity-100 focus-visible:opacity-100 transition-opacity duration-150 cursor-pointer"
                >
                  <Trash2 className="w-3.5 h-3.5" />
                </button>
              </div>
            ))}

            <button
              type="button"
              onClick={onAddShortcutClick}
              className="w-[212px] h-[126px] rounded-[12px] bg-[var(--bg-surface)] hover:bg-[var(--bg-surface-hover)] border border-[var(--border-hairline)] hover:border-[var(--border-strong)] flex flex-col items-center justify-center gap-2.5 transition-colors duration-150 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[var(--accent)] cursor-pointer"
            >
              <Plus className="w-7 h-7 text-[var(--text-secondary)]" strokeWidth={1.5} />
              <span className="text-[13px] font-medium text-[var(--text-secondary)] whitespace-nowrap">
                {t.newTab.addShortcut}
              </span>
            </button>
          </div>
        )}
      </div>

      {showKeyboardHint && (
        <p className="absolute bottom-5 left-7 text-[12px] font-mono text-[var(--text-muted)] tracking-tight hidden sm:block">
          Ctrl+T New Tab · Ctrl+L Address Bar · Ctrl+\ Split View
        </p>
      )}
    </div>
  );
}
