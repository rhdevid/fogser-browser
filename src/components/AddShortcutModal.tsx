import { FormEvent, useEffect, useRef, useState } from 'react';
import { X } from 'lucide-react';
import { SHORTCUT_SUGGESTIONS } from '../data/defaults';

interface AddShortcutModalProps {
  open: boolean;
  onClose: () => void;
  onSave: (name: string, url: string) => void;
}

export function AddShortcutModal({ open, onClose, onSave }: AddShortcutModalProps) {
  const [name, setName] = useState('');
  const [url, setUrl] = useState('');
  const inputRef = useRef<HTMLInputElement>(null);

  useEffect(() => {
    if (open) {
      setName('');
      setUrl('');
      window.setTimeout(() => inputRef.current?.focus(), 40);
    }
  }, [open]);

  useEffect(() => {
    if (!open) return;
    const onKey = (e: KeyboardEvent) => {
      if (e.key === 'Escape') onClose();
    };
    window.addEventListener('keydown', onKey);
    return () => window.removeEventListener('keydown', onKey);
  }, [open, onClose]);

  if (!open) return null;

  const handleSubmit = (e: FormEvent) => {
    e.preventDefault();
    const cleanName = name.trim();
    const cleanUrl = url.trim();
    if (!cleanName || !cleanUrl) return;
    onSave(cleanName, cleanUrl);
    onClose();
  };

  return (
    <div
      className="fixed inset-0 z-50 bg-black/60 backdrop-blur-[2px] flex items-center justify-center p-4"
      onClick={(e) => {
        if (e.target === e.currentTarget) onClose();
      }}
      role="dialog"
      aria-modal="true"
      aria-labelledby="add-shortcut-title"
    >
      <div className="w-full max-w-[400px] rounded-[12px] bg-[var(--bg-elevated)] border border-[var(--border-strong)] p-6 shadow-2xl">
        <div className="flex items-center justify-between mb-5">
          <h2 id="add-shortcut-title" className="text-[16px] font-semibold text-[var(--text-primary)]">
            Add Shortcut
          </h2>
          <button
            type="button"
            onClick={onClose}
            aria-label="Close modal"
            className="w-8 h-8 rounded-lg text-[var(--text-muted)] hover:text-[var(--text-primary)] hover:bg-[var(--bg-hover)] flex items-center justify-center transition-colors cursor-pointer"
          >
            <X className="w-4 h-4" />
          </button>
        </div>

        <form onSubmit={handleSubmit} className="space-y-4">
          <label className="block">
            <span className="block text-[12px] font-medium text-[var(--text-muted)] mb-1.5">
              Name
            </span>
            <input
              ref={inputRef}
              type="text"
              value={name}
              onChange={(e) => setName(e.target.value)}
              placeholder="Wikipedia"
              required
              className="w-full h-10 px-3 rounded-lg bg-[var(--bg-sidebar)] border border-[var(--border-hairline)] focus:border-[var(--accent)] text-[13px] text-[var(--text-primary)] placeholder:text-[var(--text-muted)] outline-none transition-colors"
            />
          </label>

          <label className="block">
            <span className="block text-[12px] font-medium text-[var(--text-muted)] mb-1.5">
              URL
            </span>
            <input
              type="text"
              value={url}
              onChange={(e) => setUrl(e.target.value)}
              placeholder="https://www.wikipedia.org"
              required
              className="w-full h-10 px-3 rounded-lg bg-[var(--bg-sidebar)] border border-[var(--border-hairline)] focus:border-[var(--accent)] text-[13px] text-[var(--text-primary)] placeholder:text-[var(--text-muted)] outline-none transition-colors"
            />
          </label>

          <div>
            <span className="block text-[12px] text-[var(--text-muted)] mb-2">
              Quick picks
            </span>
            <div className="flex flex-wrap gap-1.5">
              {SHORTCUT_SUGGESTIONS.map((item) => (
                <button
                  key={item.url}
                  type="button"
                  onClick={() => {
                    setName(item.name);
                    setUrl(item.url);
                  }}
                  className="px-2.5 py-1.5 rounded-md bg-[var(--bg-chip)] hover:bg-[var(--bg-hover)] text-[12px] text-[var(--text-secondary)] transition-colors cursor-pointer whitespace-nowrap"
                >
                  {item.name}
                </button>
              ))}
            </div>
          </div>

          <div className="flex items-center justify-end gap-2 pt-2">
            <button
              type="button"
              onClick={onClose}
              className="px-4 py-2 rounded-lg text-[13px] font-medium text-[var(--text-muted)] hover:text-[var(--text-primary)] hover:bg-[var(--bg-hover)] transition-colors cursor-pointer"
            >
              Cancel
            </button>
            <button
              type="submit"
              className="px-4 py-2 rounded-lg text-[13px] font-semibold bg-[var(--btn-primary-bg)] text-[var(--btn-primary-fg)] hover:bg-[var(--btn-primary-hover)] transition-colors cursor-pointer"
            >
              Save
            </button>
          </div>
        </form>
      </div>
    </div>
  );
}
