// Native desktop IPC bridge connecting the Fogser React UI to the pure tao + wry host.
// Falls back cleanly to standard web behavior when opened inside a regular browser.

export type ResizeDirection = 'n' | 's' | 'e' | 'w' | 'ne' | 'nw' | 'se' | 'sw';

export interface NativeViewportPayload {
  visible: boolean;
  url?: string;
  x: number;
  y: number;
  width: number;
  height: number;
  zoom?: number;
  navigate?: boolean;
}

export interface ShieldConfigPayload {
  shield_enabled: boolean;
  block_ads: boolean;
  block_youtube_ads: boolean;
  block_cookies: boolean;
}

export type NativeEvent =
  | { type: 'maximized'; value: boolean }
  | { type: 'content_navigated'; url: string }
  | { type: 'content_loaded'; url: string }
  | { type: 'open_url'; url: string }
  | { type: 'shield_blocked'; tabId: string; count: number };

declare global {
  interface Window {
    __FOGSER_DESKTOP__?: boolean;
    __FOGSER_INITIAL_URL__?: string;
    __FOGSER_SEARCH_WEB_URL__?: string;
    __fogserNativeEvent?: (event: NativeEvent) => void;
    ipc?: {
      postMessage: (message: string) => void;
    };
  }
}

export function isNativeDesktop(): boolean {
  return typeof window !== 'undefined' && Boolean(window.__FOGSER_DESKTOP__ && window.ipc);
}

export function getInitialDesktopUrl(): string | null {
  if (typeof window === 'undefined') return null;
  const raw = window.__FOGSER_INITIAL_URL__;
  return typeof raw === 'string' && raw.trim().length > 0 ? raw.trim() : null;
}

export function getNativeSearchWebUrl(): string {
  if (typeof window !== 'undefined') {
    const raw = window.__FOGSER_SEARCH_WEB_URL__;
    if (typeof raw === 'string' && raw.trim().length > 0) {
      return raw.trim().replace(/\/+$/, '');
    }
  }
  return 'https://fogser.aurvezly.biz.id';
}

function postNativeCommand(payload: Record<string, unknown>): void {
  if (!isNativeDesktop()) return;
  try {
    window.ipc?.postMessage(JSON.stringify(payload));
  } catch {
    // Ignore transient IPC serialization errors
  }
}

export function nativeDragWindow(): void {
  postNativeCommand({ cmd: 'drag_window' });
}

export function nativeDragResize(direction: ResizeDirection): void {
  postNativeCommand({ cmd: 'drag_resize', direction });
}

export function nativeMinimize(): void {
  postNativeCommand({ cmd: 'minimize' });
}

export function nativeToggleMaximize(): void {
  postNativeCommand({ cmd: 'toggle_maximize' });
}

export function nativeClose(): void {
  postNativeCommand({ cmd: 'close' });
}

export function nativeNewWindow(url: string): void {
  postNativeCommand({ cmd: 'new_window', url });
}

export function nativeViewportUpdate(payload: NativeViewportPayload): void {
  postNativeCommand({
    cmd: 'viewport_update',
    visible: payload.visible,
    url: payload.url ?? null,
    x: Math.max(0, Math.round(payload.x)),
    y: Math.max(0, Math.round(payload.y)),
    width: Math.max(1, Math.round(payload.width)),
    height: Math.max(1, Math.round(payload.height)),
    zoom: payload.zoom ?? 100,
    navigate: Boolean(payload.navigate),
  });
}

export function nativeViewportHide(): void {
  postNativeCommand({ cmd: 'viewport_hide' });
}

export function nativeViewportReload(): void {
  postNativeCommand({ cmd: 'viewport_reload' });
}

export function nativeViewportBack(): void {
  postNativeCommand({ cmd: 'viewport_back' });
}

export function nativeViewportForward(): void {
  postNativeCommand({ cmd: 'viewport_forward' });
}

export function nativeUpdateShieldSettings(config: ShieldConfigPayload): void {
  postNativeCommand({
    cmd: 'update_shield_settings',
    shield_enabled: config.shield_enabled,
    block_ads: config.block_ads,
    block_youtube_ads: config.block_youtube_ads,
    block_cookies: config.block_cookies,
  });
}

export function nativeSetActiveTab(tabId: string): void {
  postNativeCommand({ cmd: 'set_active_tab', tab_id: tabId });
}

export function nativeResetTabBlocked(tabId: string): void {
  postNativeCommand({ cmd: 'reset_tab_blocked', tab_id: tabId });
}

export function subscribeNativeEvents(handler: (event: NativeEvent) => void): () => void {
  if (typeof window === 'undefined') return () => {};
  window.__fogserNativeEvent = handler;
  return () => {
    if (window.__fogserNativeEvent === handler) {
      delete window.__fogserNativeEvent;
    }
  };
}
