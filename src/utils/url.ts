import type { InternalRoute, SearchEngine } from '../types/browser';

export const INTERNAL_ROUTES: ReadonlyArray<InternalRoute> = [
  'fogser://newtab',
  'fogser://home',
  'fogser://search',
  'fogser://downloads',
  'fogser://bookmarks',
  'fogser://history',
  'fogser://extensions',
  'fogser://settings',
  'fogser://help',
];

export function isSearchUrl(url: string): boolean {
  const lower = url.trim().toLowerCase();
  return lower === 'fogser://search' || lower.startsWith('fogser://search?');
}

export function getSearchQueryFromUrl(url: string): string {
  if (!isSearchUrl(url)) return '';
  const qIndex = url.indexOf('?');
  if (qIndex === -1) return '';
  const params = new URLSearchParams(url.slice(qIndex + 1));
  return params.get('q') || '';
}

export function buildFogserSearchUrl(query: string): string {
  const trimmed = query.trim();
  if (!trimmed) return 'fogser://search';
  return `fogser://search?q=${encodeURIComponent(trimmed)}`;
}

export function isInternalUrl(url: string): boolean {
  const lower = url.trim().toLowerCase();
  if (isSearchUrl(lower)) return true;
  return INTERNAL_ROUTES.includes(lower as InternalRoute);
}

export function normalizeUrlInput(input: string, searchEngine: SearchEngine): string {
  const trimmed = input.trim();
  if (!trimmed) return 'fogser://newtab';

  const lower = trimmed.toLowerCase();
  if (lower.startsWith('fogser://')) {
    if (isSearchUrl(trimmed)) return trimmed;
    return isInternalUrl(lower) ? lower : 'fogser://newtab';
  }

  if (lower.startsWith('http://') || lower.startsWith('https://')) {
    return trimmed;
  }

  // Domain-like check: contains a dot and no spaces
  const looksLikeDomain =
    !/\s/.test(trimmed) && /^[a-zA-Z0-9-]+(\.[a-zA-Z0-9-]+)+([/?#].*)?$/.test(trimmed);

  if (looksLikeDomain) {
    return `https://${trimmed}`;
  }

  const encoded = encodeURIComponent(trimmed);
  switch (searchEngine) {
    case 'google':
      return `https://www.google.com/search?q=${encoded}`;
    case 'bing':
      return `https://www.bing.com/search?q=${encoded}`;
    case 'duckduckgo':
      return `https://duckduckgo.com/?q=${encoded}`;
    case 'fogser':
    default:
      return buildFogserSearchUrl(trimmed);
  }
}

export function getTitleForUrl(url: string): string {
  const normalized = url.trim().toLowerCase();
  if (isSearchUrl(normalized)) {
    const q = getSearchQueryFromUrl(url);
    return q ? `${q} - Fogser Search` : 'Fogser Search';
  }
  switch (normalized) {
    case 'fogser://newtab':
      return 'New Tab';
    case 'fogser://home':
      return 'Home';
    case 'fogser://downloads':
      return 'Downloads';
    case 'fogser://bookmarks':
      return 'Bookmarks';
    case 'fogser://history':
      return 'History';
    case 'fogser://extensions':
      return 'Extensions';
    case 'fogser://settings':
      return 'Settings';
    case 'fogser://help':
      return 'Help';
    default: {
      try {
        const parsed = new URL(url);
        return parsed.hostname.replace(/^www\./, '');
      } catch {
        return url;
      }
    }
  }
}

export function getDomainLabel(url: string): string {
  if (isInternalUrl(url)) return url;
  try {
    return new URL(url).hostname.replace(/^www\./, '');
  } catch {
    return url;
  }
}

export function getInitialFromLabel(label: string): string {
  const clean = label.trim();
  if (!clean) return 'W';
  return clean.charAt(0).toUpperCase();
}
