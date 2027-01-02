import { useEffect, useRef } from 'react';
import { ExternalLink, Shield } from 'lucide-react';
import { getDomainLabel } from '../utils/url';
import {
  isNativeDesktop,
  nativeViewportHide,
  nativeViewportUpdate,
} from '../utils/nativeBridge';

interface WebFrameViewProps {
  url: string;
  zoom: number;
  reloadKey: number;
  privacyShield: boolean;
  hiddenByOverlay?: boolean;
  lastNativeUrl?: string | null;
  onLoaded: () => void;
}

function normalizeNavComparisonUrl(raw: string): string {
  const trimmed = raw.trim();
  if (!trimmed) return '';
  try {
    const parsed = new URL(trimmed);
    const isRoot = parsed.pathname === '' || parsed.pathname === '/';
    const onlyEmptyQ =
      parsed.search === '' || parsed.search === '?' || parsed.search === '?q=';
    const pathAndQuery = isRoot && onlyEmptyQ ? '' : `${parsed.pathname}${parsed.search}`;
    return `${parsed.protocol}//${parsed.host.toLowerCase()}${pathAndQuery}`;
  } catch {
    return trimmed.replace(/\/+$/, '');
  }
}

export function WebFrameView({
  url,
  zoom,
  reloadKey,
  privacyShield,
  hiddenByOverlay = false,
  lastNativeUrl = null,
  onLoaded,
}: WebFrameViewProps) {
  const scale = zoom / 100;
  const native = isNativeDesktop();
  const slotRef = useRef<HTMLDivElement>(null);
  const lastNavigatedUrlRef = useRef<string | null>(null);
  const latestRef = useRef({ url, zoom, hiddenByOverlay, lastNativeUrl });
  latestRef.current = { url, zoom, hiddenByOverlay, lastNativeUrl };

  // Hide native child WebView ONLY when this view actually unmounts (e.g. switching to Settings),
  // never on every URL/zoom/reload change.
  useEffect(() => {
    if (!native) return;
    return () => {
      nativeViewportHide();
    };
  }, [native]);

  // In native desktop mode (tao + wry), synchronize the child native WebView
  // bounds with this exact DOM slot and only request navigation when the target
  // URL genuinely changed from a non-native source.
  useEffect(() => {
    if (!native) return;
    const el = slotRef.current;
    if (!el) return;

    const pushBounds = () => {
      const current = latestRef.current;
      if (current.hiddenByOverlay) {
        nativeViewportHide();
        return;
      }
      const rect = el.getBoundingClientRect();
      if (rect.width < 8 || rect.height < 8) {
        nativeViewportHide();
        return;
      }
      const normUrl = normalizeNavComparisonUrl(current.url);
      const normNative = current.lastNativeUrl
        ? normalizeNavComparisonUrl(current.lastNativeUrl)
        : null;

      let shouldNavigate = false;
      if (normNative && normNative === normUrl) {
        lastNavigatedUrlRef.current = normUrl;
      } else if (lastNavigatedUrlRef.current !== normUrl) {
        lastNavigatedUrlRef.current = normUrl;
        shouldNavigate = true;
      }

      nativeViewportUpdate({
        visible: true,
        url: normUrl || current.url,
        x: rect.left,
        y: rect.top,
        width: rect.width,
        height: rect.height,
        zoom: current.zoom,
        navigate: shouldNavigate,
      });
    };

    pushBounds();
    const ro = new ResizeObserver(pushBounds);
    ro.observe(el);
    window.addEventListener('resize', pushBounds);

    return () => {
      ro.disconnect();
      window.removeEventListener('resize', pushBounds);
    };
  }, [native, url, zoom, hiddenByOverlay, lastNativeUrl]);

  if (native) {
    return (
      <div className="flex-1 flex flex-col min-h-0 bg-[var(--bg-viewport)]">
        <div
          ref={slotRef}
          className="flex-1 relative min-h-0 bg-[var(--bg-viewport)] flex items-center justify-center"
        >
          {hiddenByOverlay && (
            <div className="text-[12px] text-[var(--text-muted)] px-4 text-center">
              Viewing {getDomainLabel(url)}
            </div>
          )}
        </div>
      </div>
    );
  }

  return (
    <div className="flex-1 flex flex-col min-h-0 bg-[var(--bg-viewport)]">
      <div className="h-9 px-4 bg-[var(--bg-toolbar)] border-b border-[var(--border-hairline)] flex items-center justify-between gap-3 shrink-0">
        <div className="flex items-center gap-2 min-w-0 text-[12px] text-[var(--text-muted)]">
          {privacyShield && <Shield className="w-3.5 h-3.5 text-[var(--text-muted)] shrink-0" />}
          <span className="truncate">
            Viewing {getDomainLabel(url)} · Some websites restrict embedded frames.
          </span>
        </div>
        <a
          href={url}
          target="_blank"
          rel="noopener noreferrer"
          className="inline-flex items-center gap-1.5 text-[12px] font-medium text-[var(--text-secondary)] hover:text-[var(--text-primary)] transition-colors whitespace-nowrap shrink-0"
        >
          <span>Open in browser</span>
          <ExternalLink className="w-3.5 h-3.5" />
        </a>
      </div>

      <div className="flex-1 relative overflow-hidden bg-white">
        <iframe
          key={`${url}-${reloadKey}`}
          src={url}
          title={getDomainLabel(url)}
          onLoad={onLoaded}
          referrerPolicy={privacyShield ? 'no-referrer' : 'strict-origin-when-cross-origin'}
          sandbox="allow-scripts allow-same-origin allow-forms allow-popups"
          className="border-0 bg-white origin-top-left"
          style={{
            width: `${100 / scale}%`,
            height: `${100 / scale}%`,
            transform: `scale(${scale})`,
          }}
        />
      </div>
    </div>
  );
}
