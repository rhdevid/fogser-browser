import { useState } from 'react';
import { Download, Share, X } from 'lucide-react';
import { usePWAInstall } from '../hooks/usePWAInstall';

interface PWAInstallButtonProps {
  compact?: boolean;
  locale?: 'en' | 'id';
}

export function PWAInstallButton({ compact = false, locale = 'en' }: PWAInstallButtonProps) {
  const { isInstallable, isInstalled, isIOS, install } = usePWAInstall();
  const [showIOSGuide, setShowIOSGuide] = useState(false);

  if (isInstalled) {
    return null;
  }

  const label = locale === 'id' ? 'Pasang App' : 'Install App';
  const iosLabel = locale === 'id' ? 'Pasang iOS' : 'Install iOS';

  if (isInstallable) {
    return (
      <button
        type="button"
        onClick={() => void install()}
        title={locale === 'id' ? 'Pasang Fogser di perangkat Anda' : 'Install Fogser on your device'}
        className={`inline-flex items-center gap-1.5 rounded-[8px] bg-[var(--bg-surface)] hover:bg-[var(--bg-surface-hover)] border border-[var(--border-hairline)] hover:border-[var(--border-strong)] text-[var(--text-primary)] font-medium transition-colors cursor-pointer whitespace-nowrap ${
          compact ? 'h-8 px-2.5 text-[12px]' : 'h-9 px-3.5 text-[12.5px]'
        }`}
      >
        <Download className="w-3.5 h-3.5 shrink-0" />
        <span>{label}</span>
      </button>
    );
  }

  if (isIOS) {
    return (
      <>
        <button
          type="button"
          onClick={() => setShowIOSGuide(true)}
          title={locale === 'id' ? 'Cara pasang di iPhone atau iPad' : 'Install on iPhone or iPad'}
          className={`inline-flex items-center gap-1.5 rounded-[8px] bg-[var(--bg-surface)] hover:bg-[var(--bg-surface-hover)] border border-[var(--border-hairline)] hover:border-[var(--border-strong)] text-[var(--text-secondary)] hover:text-[var(--text-primary)] font-medium transition-colors cursor-pointer whitespace-nowrap ${
            compact ? 'h-8 px-2.5 text-[12px]' : 'h-9 px-3.5 text-[12.5px]'
          }`}
        >
          <Share className="w-3.5 h-3.5 shrink-0" />
          <span>{iosLabel}</span>
        </button>

        {showIOSGuide && (
          <div
            className="fixed inset-0 z-50 bg-black/60 backdrop-blur-[2px] flex items-center justify-center p-4"
            onClick={(e) => {
              if (e.target === e.currentTarget) setShowIOSGuide(false);
            }}
          >
            <div className="w-full max-w-sm rounded-[14px] bg-[var(--bg-elevated)] border border-[var(--border-strong)] p-5 shadow-2xl">
              <div className="flex items-start justify-between gap-3">
                <h3 className="text-[16px] font-semibold text-[var(--text-primary)]">
                  {locale === 'id' ? 'Pasang di iPhone / iPad' : 'Install on iPhone / iPad'}
                </h3>
                <button
                  type="button"
                  onClick={() => setShowIOSGuide(false)}
                  aria-label="Close"
                  className="w-7 h-7 rounded-md text-[var(--text-muted)] hover:text-[var(--text-primary)] hover:bg-[var(--bg-hover)] flex items-center justify-center cursor-pointer"
                >
                  <X className="w-4 h-4" />
                </button>
              </div>
              <ol className="mt-3 space-y-2 text-[13px] text-[var(--text-secondary)] leading-relaxed list-decimal list-inside">
                {locale === 'id' ? (
                  <>
                    <li>Ketuk tombol <strong>Bagikan (Share)</strong> di bilah Safari.</li>
                    <li>Gulir ke bawah lalu pilih <strong>Tambahkan ke Layar Utama</strong>.</li>
                    <li>Ketuk <strong>Tambah</strong> untuk membuka Fogser seperti aplikasi.</li>
                  </>
                ) : (
                  <>
                    <li>Tap the <strong>Share</strong> button in the Safari toolbar.</li>
                    <li>Scroll down and tap <strong>Add to Home Screen</strong>.</li>
                    <li>Tap <strong>Add</strong> to launch Fogser like a native app.</li>
                  </>
                )}
              </ol>
              <button
                type="button"
                onClick={() => setShowIOSGuide(false)}
                className="mt-5 w-full h-9 rounded-[8px] bg-[var(--accent)] hover:opacity-90 text-[#111318] text-[13px] font-semibold transition-opacity cursor-pointer"
              >
                {locale === 'id' ? 'Mengerti' : 'Got it'}
              </button>
            </div>
          </div>
        )}
      </>
    );
  }

  return null;
}
