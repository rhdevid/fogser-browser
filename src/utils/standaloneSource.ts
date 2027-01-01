export const STANDALONE_HTML = `<!DOCTYPE html>
<html lang="en">
<head>
  <meta charset="UTF-8" />
  <meta name="viewport" content="width=device-width, initial-scale=1.0" />
  <title>Fogser Browser</title>
  <link rel="stylesheet" href="style.css" />
</head>
<body>
  <div class="desktop-bg">
    <div class="browser-window" id="browserWindow">
      <!-- Left Vertical Sidebar -->
      <aside class="sidebar">
        <div class="sidebar-brand">
          <svg class="brand-logo" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round">
            <path d="M5 19V7a2 2 0 0 1 2-2h12" />
            <path d="M5 12h10" />
            <path d="M9 19l2-7" />
          </svg>
          <span class="brand-name">Fogser</span>
        </div>

        <nav class="sidebar-nav">
          <div id="tabList" class="tab-list"></div>

          <div class="nav-group">
            <button class="nav-item" data-route="fogser://home">Home</button>
            <button class="nav-item" data-route="fogser://downloads">Downloads</button>
            <button class="nav-item" data-route="fogser://bookmarks">Bookmarks</button>
            <button class="nav-item" data-route="fogser://history">History</button>
            <button class="nav-item" data-route="fogser://extensions">Extensions</button>
            <button class="nav-item" id="newTabNavBtn">+ New Tab</button>
          </div>
        </nav>

        <div class="sidebar-footer">
          <button class="nav-item" data-route="fogser://settings">Settings</button>
          <button class="nav-item" data-route="fogser://help">Help</button>
        </div>
      </aside>

      <!-- Main Column -->
      <div class="browser-main">
        <header class="toolbar">
          <div class="nav-controls">
            <button class="icon-btn" id="backBtn" title="Back">&#8592;</button>
            <button class="icon-btn" id="forwardBtn" title="Forward">&#8594;</button>
            <button class="icon-btn" id="reloadBtn" title="Reload">&#8635;</button>
            <button class="icon-btn" id="homeBtn" title="Home">&#8962;</button>
          </div>

          <form class="omnibox" id="omniboxForm">
            <span class="omnibox-lock" aria-hidden="true">&#128274;</span>
            <input type="text" id="urlInput" value="fogser://newtab" autocomplete="off" spellcheck="false" />
            <button type="button" class="zoom-badge" id="zoomBtn" title="Cycle Zoom">100%</button>
            <button type="button" class="omnibox-btn" id="bookmarkBtn" title="Bookmark">&#9734;</button>
            <button type="submit" class="omnibox-btn" title="Go">&#128269;</button>
          </form>

          <div class="toolbar-actions">
            <button class="action-btn" id="shareBtn">Share</button>
            <button class="action-btn" id="splitBtn">Split View</button>
            <button class="action-btn" id="newWindowBtn">New Window</button>
            <button class="icon-btn" id="maximizeBtn" title="Toggle Maximize">&#9633;</button>
          </div>
        </header>

        <main class="viewport" id="viewport">
          <div class="pane" id="primaryPane"></div>
          <div class="pane hidden" id="secondaryPane"></div>
        </main>
      </div>
    </div>
  </div>

  <!-- Add Shortcut Modal -->
  <div class="modal-backdrop hidden" id="shortcutModal">
    <form class="modal" id="shortcutForm">
      <h2>Add Shortcut</h2>
      <label>
        Name
        <input type="text" id="shortcutName" placeholder="Wikipedia" required />
      </label>
      <label>
        URL
        <input type="text" id="shortcutUrl" placeholder="https://www.wikipedia.org" required />
      </label>
      <div class="modal-actions">
        <button type="button" class="action-btn" id="cancelShortcutBtn">Cancel</button>
        <button type="submit" class="primary-btn">Save</button>
      </div>
    </form>
  </div>

  <script src="script.js"></script>
</body>
</html>
`;

export const STANDALONE_CSS = `* {
  box-sizing: border-box;
  margin: 0;
  padding: 0;
}

:root {
  --bg-desktop: #17181a;
  --bg-window: #121315;
  --bg-sidebar: #111214;
  --bg-toolbar: #161719;
  --bg-viewport: #131416;
  --bg-surface: #1d1e21;
  --bg-surface-hover: #26282c;
  --border: rgba(255, 255, 255, 0.07);
  --text-primary: #f2f3f5;
  --text-secondary: #a1a5ae;
  --text-muted: #70747d;
}

html, body {
  height: 100%;
  font-family: "Plus Jakarta Sans", -apple-system, BlinkMacSystemFont, "Segoe UI", sans-serif;
  background: var(--bg-desktop);
  color: var(--text-primary);
}

.desktop-bg {
  height: 100%;
  padding: 18px;
  display: flex;
}

.desktop-bg.maximized {
  padding: 0;
}

.browser-window {
  flex: 1;
  display: flex;
  background: var(--bg-window);
  border: 1px solid var(--border);
  border-radius: 12px;
  overflow: hidden;
  box-shadow: 0 24px 60px rgba(0, 0, 0, 0.55);
}

.desktop-bg.maximized .browser-window {
  border-radius: 0;
  border: none;
}

.sidebar {
  width: 220px;
  flex-shrink: 0;
  background: var(--bg-sidebar);
  border-right: 1px solid var(--border);
  display: flex;
  flex-direction: column;
}

.sidebar-brand {
  height: 52px;
  padding: 0 18px;
  display: flex;
  align-items: center;
  gap: 10px;
  border-bottom: 1px solid var(--border);
}

.brand-logo {
  width: 20px;
  height: 20px;
}

.brand-name {
  font-size: 15px;
  font-weight: 600;
  letter-spacing: -0.01em;
}

.sidebar-nav {
  flex: 1;
  padding: 12px 8px;
  display: flex;
  flex-direction: column;
  gap: 12px;
  overflow-y: auto;
}

.tab-list, .nav-group {
  display: flex;
  flex-direction: column;
  gap: 2px;
}

.tab-item, .nav-item {
  width: 100%;
  height: 36px;
  padding: 0 12px;
  border: none;
  border-radius: 8px;
  background: transparent;
  color: var(--text-secondary);
  font-size: 13px;
  font-weight: 500;
  text-align: left;
  cursor: pointer;
  display: flex;
  align-items: center;
  justify-content: space-between;
  transition: background 150ms ease, color 150ms ease;
}

.tab-item:hover, .nav-item:hover {
  background: rgba(255, 255, 255, 0.05);
  color: var(--text-primary);
}

.tab-item.active {
  background: var(--bg-surface-hover);
  color: var(--text-primary);
}

.tab-close {
  background: transparent;
  border: none;
  color: var(--text-muted);
  cursor: pointer;
  font-size: 15px;
  padding: 0 4px;
}

.tab-close:hover {
  color: var(--text-primary);
}

.sidebar-footer {
  padding: 10px 8px 14px;
  border-top: 1px solid var(--border);
  display: flex;
  flex-direction: column;
  gap: 2px;
}

.browser-main {
  flex: 1;
  min-width: 0;
  display: flex;
  flex-direction: column;
}

.toolbar {
  height: 52px;
  padding: 0 14px;
  background: var(--bg-toolbar);
  border-bottom: 1px solid var(--border);
  display: flex;
  align-items: center;
  gap: 10px;
}

.nav-controls, .toolbar-actions {
  display: flex;
  align-items: center;
  gap: 6px;
}

.icon-btn {
  width: 30px;
  height: 30px;
  border: none;
  border-radius: 6px;
  background: transparent;
  color: var(--text-secondary);
  cursor: pointer;
  font-size: 15px;
}

.icon-btn:hover:not(:disabled) {
  background: rgba(255, 255, 255, 0.07);
  color: var(--text-primary);
}

.icon-btn:disabled {
  opacity: 0.35;
  cursor: default;
}

.omnibox {
  flex: 1;
  height: 34px;
  padding: 0 10px;
  background: #1f2023;
  border: 1px solid var(--border);
  border-radius: 8px;
  display: flex;
  align-items: center;
  gap: 8px;
}

.omnibox input {
  flex: 1;
  min-width: 0;
  border: none;
  outline: none;
  background: transparent;
  color: var(--text-primary);
  font-size: 13px;
}

.omnibox-lock {
  font-size: 12px;
  opacity: 0.6;
}

.zoom-badge {
  border: none;
  background: rgba(255, 255, 255, 0.08);
  color: var(--text-secondary);
  border-radius: 5px;
  padding: 2px 6px;
  font-size: 11px;
  cursor: pointer;
  font-variant-numeric: tabular-nums;
}

.omnibox-btn {
  border: none;
  background: transparent;
  color: var(--text-secondary);
  cursor: pointer;
  font-size: 14px;
}

.action-btn {
  height: 30px;
  padding: 0 11px;
  border: 1px solid var(--border);
  border-radius: 7px;
  background: rgba(255, 255, 255, 0.04);
  color: var(--text-primary);
  font-size: 12px;
  font-weight: 500;
  cursor: pointer;
  white-space: nowrap;
}

.action-btn:hover {
  background: rgba(255, 255, 255, 0.09);
}

.viewport {
  flex: 1;
  display: flex;
  background: var(--bg-viewport);
  overflow: hidden;
}

.pane {
  flex: 1;
  min-width: 0;
  height: 100%;
  overflow-y: auto;
  display: flex;
  flex-direction: column;
}

.pane + .pane {
  border-left: 1px solid var(--border);
}

.hidden {
  display: none !important;
}

.newtab {
  flex: 1;
  display: flex;
  flex-direction: column;
  align-items: center;
  justify-content: center;
  padding: 40px;
  gap: 44px;
}

.hero-greeting {
  text-align: center;
}

.hero-greeting h1 {
  font-size: 32px;
  font-weight: 600;
  letter-spacing: -0.02em;
}

.hero-time {
  margin-top: 8px;
  font-size: 13px;
  color: var(--text-muted);
  font-variant-numeric: tabular-nums;
}

.shortcut-grid {
  display: flex;
  flex-wrap: wrap;
  justify-content: center;
  gap: 16px;
}

.shortcut-card {
  width: 210px;
  height: 124px;
  border-radius: 12px;
  background: var(--bg-surface);
  border: 1px solid var(--border);
  color: var(--text-primary);
  cursor: pointer;
  display: flex;
  flex-direction: column;
  align-items: center;
  justify-content: center;
  gap: 10px;
  transition: background 160ms ease, border-color 160ms ease;
}

.shortcut-card:hover {
  background: var(--bg-surface-hover);
  border-color: rgba(255, 255, 255, 0.14);
}

.shortcut-plus {
  font-size: 28px;
  font-weight: 300;
  color: var(--text-secondary);
}

.page-container {
  max-width: 760px;
  width: 100%;
  margin: 0 auto;
  padding: 48px 32px;
}

.page-container h2 {
  font-size: 24px;
  font-weight: 600;
  margin-bottom: 20px;
}

.list-row {
  padding: 12px 0;
  border-bottom: 1px solid var(--border);
  display: flex;
  align-items: center;
  justify-content: space-between;
  gap: 12px;
}

.list-link {
  background: none;
  border: none;
  color: var(--text-primary);
  font-size: 14px;
  cursor: pointer;
  text-align: left;
}

.list-meta {
  font-size: 12px;
  color: var(--text-muted);
}

.browser-iframe {
  width: 100%;
  height: 100%;
  border: none;
  background: #ffffff;
}

.modal-backdrop {
  position: fixed;
  inset: 0;
  background: rgba(0, 0, 0, 0.6);
  display: flex;
  align-items: center;
  justify-content: center;
}

.modal {
  width: 360px;
  padding: 22px;
  border-radius: 12px;
  background: #1a1c1f;
  border: 1px solid var(--border);
  display: flex;
  flex-direction: column;
  gap: 14px;
}

.modal label {
  display: flex;
  flex-direction: column;
  gap: 6px;
  font-size: 12px;
  color: var(--text-secondary);
}

.modal input {
  height: 36px;
  padding: 0 10px;
  border-radius: 7px;
  border: 1px solid var(--border);
  background: #121315;
  color: var(--text-primary);
}

.modal-actions {
  display: flex;
  justify-content: flex-end;
  gap: 8px;
}

.primary-btn {
  height: 30px;
  padding: 0 14px;
  border: none;
  border-radius: 7px;
  background: #f2f3f5;
  color: #111214;
  font-size: 12px;
  font-weight: 600;
  cursor: pointer;
}
`;

export const STANDALONE_JS = `const state = {
  userName: "Alex",
  splitView: false,
  tabs: [{ id: "t1", title: "New Tab", url: "fogser://newtab", history: ["fogser://newtab"], index: 0, zoom: 100 }],
  activeTabId: "t1",
  shortcuts: JSON.parse(localStorage.getItem("fogser_shortcuts") || "[]"),
  bookmarks: JSON.parse(localStorage.getItem("fogser_bookmarks") || "[]"),
  history: JSON.parse(localStorage.getItem("fogser_history") || "[]"),
};

const els = {
  tabList: document.getElementById("tabList"),
  urlInput: document.getElementById("urlInput"),
  omniboxForm: document.getElementById("omniboxForm"),
  backBtn: document.getElementById("backBtn"),
  forwardBtn: document.getElementById("forwardBtn"),
  reloadBtn: document.getElementById("reloadBtn"),
  homeBtn: document.getElementById("homeBtn"),
  zoomBtn: document.getElementById("zoomBtn"),
  bookmarkBtn: document.getElementById("bookmarkBtn"),
  shareBtn: document.getElementById("shareBtn"),
  splitBtn: document.getElementById("splitBtn"),
  newWindowBtn: document.getElementById("newWindowBtn"),
  maximizeBtn: document.getElementById("maximizeBtn"),
  primaryPane: document.getElementById("primaryPane"),
  secondaryPane: document.getElementById("secondaryPane"),
  desktopBg: document.querySelector(".desktop-bg"),
  shortcutModal: document.getElementById("shortcutModal"),
  shortcutForm: document.getElementById("shortcutForm"),
  shortcutName: document.getElementById("shortcutName"),
  shortcutUrl: document.getElementById("shortcutUrl"),
  cancelShortcutBtn: document.getElementById("cancelShortcutBtn"),
};

function getActiveTab() {
  return state.tabs.find((t) => t.id === state.activeTabId) || state.tabs[0];
}

function normalizeUrl(raw) {
  const val = raw.trim();
  if (!val) return "fogser://newtab";
  if (val.startsWith("fogser://") || val.startsWith("http://") || val.startsWith("https://")) return val;
  if (/^[^\\s]+\\.[^\\s]+/.test(val)) return "https://" + val;
  return "https://duckduckgo.com/?q=" + encodeURIComponent(val);
}

function titleFor(url) {
  if (url === "fogser://newtab") return "New Tab";
  if (url.startsWith("fogser://")) return url.replace("fogser://", "").replace(/^./, (c) => c.toUpperCase());
  try { return new URL(url).hostname.replace(/^www\\./, ""); } catch { return url; }
}

function navigate(url, push = true) {
  const tab = getActiveTab();
  const next = normalizeUrl(url);
  if (push) {
    tab.history = tab.history.slice(0, tab.index + 1);
    tab.history.push(next);
    tab.index = tab.history.length - 1;
  }
  tab.url = next;
  tab.title = titleFor(next);
  state.history.unshift({ title: tab.title, url: next, time: new Date().toLocaleTimeString() });
  localStorage.setItem("fogser_history", JSON.stringify(state.history.slice(0, 60)));
  render();
}

function addTab(url = "fogser://newtab") {
  const id = "t" + Date.now();
  state.tabs.push({ id, title: titleFor(url), url, history: [url], index: 0, zoom: 100 });
  state.activeTabId = id;
  render();
}

function formatClock() {
  const now = new Date();
  const time = now.toLocaleTimeString([], { hour: "2-digit", minute: "2-digit" });
  const date = now.toLocaleDateString([], { weekday: "short", month: "short", day: "numeric" });
  return time + " · " + date;
}

function renderNewTab(target) {
  const shortcutCards = state.shortcuts.map((s) =>
    \`<button class="shortcut-card" data-open="\${s.url}">
      <strong>\${s.name}</strong>
      <span class="list-meta">\${titleFor(s.url)}</span>
    </button>\`
  ).join("");

  target.innerHTML = \`
    <section class="newtab">
      <div class="hero-greeting">
        <h1>Welcome back, \${state.userName}</h1>
        <p class="hero-time" id="liveClock">\${formatClock()}</p>
      </div>
      <div class="shortcut-grid">
        \${shortcutCards}
        <button class="shortcut-card" id="addShortcutBtn">
          <span class="shortcut-plus">+</span>
          <span>Add Shortcut</span>
        </button>
      </div>
    </section>\`;

  target.querySelectorAll("[data-open]").forEach((btn) => {
    btn.addEventListener("click", () => navigate(btn.dataset.open));
  });
  const addBtn = target.querySelector("#addShortcutBtn");
  if (addBtn) addBtn.addEventListener("click", () => els.shortcutModal.classList.remove("hidden"));
}

function renderPane(target, url) {
  if (url === "fogser://newtab" || url === "fogser://home") {
    renderNewTab(target);
  } else if (url === "fogser://bookmarks") {
    target.innerHTML = \`<div class="page-container"><h2>Bookmarks</h2>\${
      state.bookmarks.length
        ? state.bookmarks.map((b) => \`<div class="list-row"><button class="list-link" data-open="\${b.url}">\${b.title}</button><span class="list-meta">\${b.url}</span></div>\`).join("")
        : '<p class="list-meta">No bookmarks saved yet. Click the star icon in the address bar.</p>'
    }</div>\`;
    target.querySelectorAll("[data-open]").forEach((btn) => btn.addEventListener("click", () => navigate(btn.dataset.open)));
  } else if (url === "fogser://history") {
    target.innerHTML = \`<div class="page-container"><h2>History</h2>\${
      state.history.map((h) => \`<div class="list-row"><button class="list-link" data-open="\${h.url}">\${h.title}</button><span class="list-meta">\${h.time}</span></div>\`).join("")
    }</div>\`;
    target.querySelectorAll("[data-open]").forEach((btn) => btn.addEventListener("click", () => navigate(btn.dataset.open)));
  } else if (url.startsWith("fogser://")) {
    target.innerHTML = \`<div class="page-container"><h2>\${titleFor(url)}</h2><p class="list-meta">Fogser internal page: \${url}</p></div>\`;
  } else {
    target.innerHTML = \`<iframe class="browser-iframe" src="\${url}" sandbox="allow-scripts allow-same-origin allow-forms"></iframe>\`;
  }
}

function render() {
  const tab = getActiveTab();
  els.urlInput.value = tab.url;
  els.zoomBtn.textContent = tab.zoom + "%";
  els.backBtn.disabled = tab.index <= 0;
  els.forwardBtn.disabled = tab.index >= tab.history.length - 1;
  els.bookmarkBtn.textContent = state.bookmarks.some((b) => b.url === tab.url) ? "★" : "☆";

  els.tabList.innerHTML = state.tabs.map((t) =>
    \`<button class="tab-item \${t.id === tab.id ? "active" : ""}" data-tab="\${t.id}">
      <span>\${t.title}</span>
      \${state.tabs.length > 1 ? \`<span class="tab-close" data-close="\${t.id}">&times;</span>\` : ""}
    </button>\`
  ).join("");

  els.tabList.querySelectorAll("[data-tab]").forEach((el) => {
    el.addEventListener("click", (e) => {
      if (e.target.dataset.close) {
        state.tabs = state.tabs.filter((t) => t.id !== e.target.dataset.close);
        if (!state.tabs.some((t) => t.id === state.activeTabId)) state.activeTabId = state.tabs[0].id;
        render();
        return;
      }
      state.activeTabId = el.dataset.tab;
      render();
    });
  });

  renderPane(els.primaryPane, tab.url);
  els.secondaryPane.classList.toggle("hidden", !state.splitView);
  if (state.splitView) renderPane(els.secondaryPane, "fogser://bookmarks");
}

els.omniboxForm.addEventListener("submit", (e) => { e.preventDefault(); navigate(els.urlInput.value); });
els.backBtn.addEventListener("click", () => { const t = getActiveTab(); if (t.index > 0) { t.index--; navigate(t.history[t.index], false); } });
els.forwardBtn.addEventListener("click", () => { const t = getActiveTab(); if (t.index < t.history.length - 1) { t.index++; navigate(t.history[t.index], false); } });
els.reloadBtn.addEventListener("click", () => render());
els.homeBtn.addEventListener("click", () => navigate("fogser://newtab"));
els.zoomBtn.addEventListener("click", () => {
  const levels = [90, 100, 110, 125];
  const t = getActiveTab();
  t.zoom = levels[(levels.indexOf(t.zoom) + 1) % levels.length];
  render();
});
els.bookmarkBtn.addEventListener("click", () => {
  const t = getActiveTab();
  const idx = state.bookmarks.findIndex((b) => b.url === t.url);
  if (idx >= 0) state.bookmarks.splice(idx, 1);
  else state.bookmarks.unshift({ title: t.title, url: t.url });
  localStorage.setItem("fogser_bookmarks", JSON.stringify(state.bookmarks));
  render();
});
els.shareBtn.addEventListener("click", () => navigator.clipboard?.writeText(getActiveTab().url));
els.splitBtn.addEventListener("click", () => { state.splitView = !state.splitView; render(); });
els.newWindowBtn.addEventListener("click", () => addTab());
els.maximizeBtn.addEventListener("click", () => els.desktopBg.classList.toggle("maximized"));
document.getElementById("newTabNavBtn").addEventListener("click", () => addTab());
document.querySelectorAll("[data-route]").forEach((btn) => btn.addEventListener("click", () => navigate(btn.dataset.route)));
els.cancelShortcutBtn.addEventListener("click", () => els.shortcutModal.classList.add("hidden"));
els.shortcutForm.addEventListener("submit", (e) => {
  e.preventDefault();
  state.shortcuts.push({ name: els.shortcutName.value.trim(), url: normalizeUrl(els.shortcutUrl.value) });
  localStorage.setItem("fogser_shortcuts", JSON.stringify(state.shortcuts));
  els.shortcutForm.reset();
  els.shortcutModal.classList.add("hidden");
  render();
});

setInterval(() => {
  const clock = document.getElementById("liveClock");
  if (clock) clock.textContent = formatClock();
}, 15000);

render();
`;

export function buildSingleFileHtml(): string {
  return STANDALONE_HTML.replace(
    '<link rel="stylesheet" href="style.css" />',
    `<style>\n${STANDALONE_CSS}\n</style>`
  ).replace(
    '<script src="script.js"></script>',
    `<script>\n${STANDALONE_JS}\n</script>`
  );
}

export function triggerFileDownload(fileName: string, content: string, mimeType = 'text/html') {
  const blob = new Blob([content], { type: mimeType });
  const url = URL.createObjectURL(blob);
  const link = document.createElement('a');
  link.href = url;
  link.download = fileName;
  document.body.appendChild(link);
  link.click();
  document.body.removeChild(link);
  URL.revokeObjectURL(url);
}
