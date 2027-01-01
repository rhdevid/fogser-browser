import { useMemo, useState } from 'react';
import { RotateCcw, Search } from 'lucide-react';
import type {
  AccentColor,
  AuthUser,
  BrowserSettings,
  FontFamilyOption,
  FontSizeOption,
  SearchEngine,
  SidebarPosition,
  StartupBehavior,
  TabCloseBehavior,
  ThemeMode,
  ThemeTone,
} from '../types/browser';
import { USER_AVATAR_PATH } from '../data/defaults';
import { FogserLogo } from './FogserLogo';

type SettingsTab =
  | 'profile'
  | 'general'
  | 'appearance'
  | 'search'
  | 'privacy'
  | 'downloads'
  | 'system'
  | 'about';

const TABS: Array<{ id: SettingsTab; label: string }> = [
  { id: 'profile', label: 'Profile' },
  { id: 'general', label: 'General' },
  { id: 'appearance', label: 'Appearance' },
  { id: 'search', label: 'Search Engine' },
  { id: 'privacy', label: 'Privacy & Security' },
  { id: 'downloads', label: 'Downloads' },
  { id: 'system', label: 'System & Performance' },
  { id: 'about', label: 'About Fogser' },
];

interface SettingsViewProps {
  settings: BrowserSettings;
  authUser: AuthUser | null;
  readerTint: boolean;
  onUpdate: (patch: Partial<BrowserSettings>) => void;
  onOpenAuthModal: () => void;
  onSignOut: () => void;
  onClearBrowsingData: () => void;
  onResetAll: () => void;
  onNotify: (msg: string) => void;
}

function Toggle({
  checked,
  label,
  onChange,
}: {
  checked: boolean;
  label: string;
  onChange: (next: boolean) => void;
}) {
  return (
    <button
      type="button"
      role="switch"
      aria-checked={checked}
      aria-label={label}
      onClick={() => onChange(!checked)}
      className={`relative w-10 h-[22px] rounded-full shrink-0 transition-colors duration-150 cursor-pointer focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[var(--accent)] ${
        checked ? 'bg-[var(--toggle-on)]' : 'bg-[var(--toggle-off)]'
      }`}
    >
      <span
        className={`absolute top-[3px] left-[3px] w-4 h-4 rounded-full bg-white shadow-sm transition-transform duration-150 ${
          checked ? 'translate-x-[18px]' : 'translate-x-0'
        }`}
      />
    </button>
  );
}

function SettingRow({
  title,
  description,
  control,
}: {
  title: string;
  description?: string;
  control: React.ReactNode;
}) {
  return (
    <div className="px-5 py-4 flex flex-wrap items-center justify-between gap-4">
      <div className="min-w-0 flex-1">
        <div className="text-[13.5px] font-medium text-[var(--text-primary)]">{title}</div>
        {description && (
          <div className="text-[12px] text-[var(--text-muted)] mt-0.5 leading-relaxed">
            {description}
          </div>
        )}
      </div>
      <div className="shrink-0">{control}</div>
    </div>
  );
}

export function SettingsView({
  settings,
  authUser,
  readerTint,
  onUpdate,
  onOpenAuthModal,
  onSignOut,
  onClearBrowsingData,
  onResetAll,
  onNotify,
}: SettingsViewProps) {
  const [activeTab, setActiveTab] = useState<SettingsTab>('profile');
  const [query, setQuery] = useState('');
  const [avatarFailed, setAvatarFailed] = useState(false);
  const [editingProfile, setEditingProfile] = useState(false);
  const [draftName, setDraftName] = useState(settings.userName);
  const [draftEmail, setDraftEmail] = useState(settings.userEmail);
  const [editingLocation, setEditingLocation] = useState(false);
  const [draftLocation, setDraftLocation] = useState(settings.downloadLocation);

  const selectClass =
    'h-8 px-3 rounded-[7px] bg-[var(--bg-control)] border border-[var(--border-hairline)] text-[12.5px] text-[var(--text-secondary)] outline-none focus:border-[var(--accent)] cursor-pointer';
  const btnClass =
    'h-8 px-3.5 rounded-[7px] bg-[var(--bg-control)] hover:bg-[var(--bg-control-hover)] border border-[var(--border-hairline)] text-[12px] font-medium text-[var(--text-secondary)] transition-colors cursor-pointer whitespace-nowrap';

  const q = query.trim().toLowerCase();

  const matchesSearch = useMemo(() => {
    if (!q) return null;
    const allItems: Array<{ tab: string; title: string; description: string; control: React.ReactNode }> = [
      {
        tab: 'Profile',
        title: 'Offer to save passwords',
        description: 'Prompt to save credentials locally when signing in.',
        control: (
          <Toggle
            checked={settings.offerSavePasswords}
            label="Offer to save passwords"
            onChange={(v) => onUpdate({ offerSavePasswords: v })}
          />
        ),
      },
      {
        tab: 'General',
        title: 'On startup',
        description: 'Choose what opens when Fogser launches.',
        control: (
          <select
            value={settings.startupBehavior}
            onChange={(e) => onUpdate({ startupBehavior: e.target.value as StartupBehavior })}
            className={selectClass}
          >
            <option value="newtab">Open the New Tab page</option>
            <option value="restore">Continue where you left off</option>
          </select>
        ),
      },
      {
        tab: 'General',
        title: 'Language',
        description: 'Preferred display language for internal pages.',
        control: (
          <select
            value={settings.language}
            onChange={(e) => onUpdate({ language: e.target.value })}
            className={selectClass}
          >
            <option value="English (US)">English (US)</option>
            <option value="Bahasa Indonesia">Bahasa Indonesia</option>
          </select>
        ),
      },
      {
        tab: 'General',
        title: 'Check spelling while typing',
        description: 'Use browser spell check in input fields.',
        control: (
          <Toggle
            checked={settings.checkSpelling}
            label="Check spelling while typing"
            onChange={(v) => onUpdate({ checkSpelling: v })}
          />
        ),
      },
      {
        tab: 'Appearance',
        title: 'Theme mode',
        description: 'Switch between Dark, Light, or System appearance.',
        control: (
          <select
            value={settings.themeMode}
            onChange={(e) => {
              const mode = e.target.value as ThemeMode;
              const isLightTarget =
                mode === 'light' ||
                (mode === 'system' &&
                  !window.matchMedia('(prefers-color-scheme: dark)').matches);
              onUpdate({
                themeMode: mode,
                themeTone: isLightTarget ? 'paper' : 'carbon',
              });
            }}
            className={selectClass}
          >
            <option value="dark">Dark</option>
            <option value="light">Light</option>
            <option value="system">System</option>
          </select>
        ),
      },
      {
        tab: 'Appearance',
        title: 'Surface tone',
        description: 'Color tone for the browser shell.',
        control: (
          <select
            value={settings.themeTone}
            onChange={(e) => onUpdate({ themeTone: e.target.value as ThemeTone })}
            className={selectClass}
          >
            <option value="carbon">Dark Carbon</option>
            <option value="obsidian">Obsidian</option>
            <option value="slate">Matte Slate</option>
            <option value="midnight">Midnight</option>
            <option value="paper">Pure Light</option>
            <option value="alabaster">Alabaster</option>
            <option value="stone">Warm Stone</option>
          </select>
        ),
      },
      {
        tab: 'Appearance',
        title: 'Font size',
        description: 'Adjust UI text scaling.',
        control: (
          <select
            value={settings.fontSize}
            onChange={(e) => onUpdate({ fontSize: e.target.value as FontSizeOption })}
            className={selectClass}
          >
            <option value="small">Small</option>
            <option value="medium">Medium</option>
            <option value="large">Large</option>
            <option value="xlarge">Very large</option>
          </select>
        ),
      },
      {
        tab: 'Appearance',
        title: 'Page zoom',
        description: 'Default zoom level for new tabs.',
        control: (
          <select
            value={settings.defaultPageZoom}
            onChange={(e) => onUpdate({ defaultPageZoom: Number(e.target.value) })}
            className={selectClass}
          >
            <option value={80}>80%</option>
            <option value={90}>90%</option>
            <option value={100}>100%</option>
            <option value={110}>110%</option>
            <option value={125}>125%</option>
          </select>
        ),
      },
      {
        tab: 'Appearance',
        title: 'Show Home button',
        description: 'Display the Home button next to Reload.',
        control: (
          <Toggle
            checked={settings.showHomeButton}
            label="Show Home button"
            onChange={(v) => onUpdate({ showHomeButton: v })}
          />
        ),
      },
      {
        tab: 'Appearance',
        title: 'Show bookmarks bar',
        description: 'Show a slim bar with saved Bookmarks Bar items.',
        control: (
          <Toggle
            checked={settings.showBookmarksBar}
            label="Show bookmarks bar"
            onChange={(v) => onUpdate({ showBookmarksBar: v })}
          />
        ),
      },
      {
        tab: 'Appearance',
        title: 'Sidebar position',
        description: 'Dock vertical tabs on the left or right side.',
        control: (
          <select
            value={settings.sidebarPosition}
            onChange={(e) => onUpdate({ sidebarPosition: e.target.value as SidebarPosition })}
            className={selectClass}
          >
            <option value="left">Left</option>
            <option value="right">Right</option>
          </select>
        ),
      },
      {
        tab: 'Search Engine',
        title: 'Default search engine',
        description: 'Used when searching from the address bar.',
        control: (
          <select
            value={settings.searchEngine}
            onChange={(e) => onUpdate({ searchEngine: e.target.value as SearchEngine })}
            className={selectClass}
          >
            <option value="fogser">Fogser Search</option>
            <option value="duckduckgo">DuckDuckGo</option>
            <option value="google">Google</option>
            <option value="bing">Bing</option>
          </select>
        ),
      },
      {
        tab: 'Privacy & Security',
        title: 'Block third-party cookies',
        description: 'Prevent sites from tracking across domains.',
        control: (
          <Toggle
            checked={settings.blockThirdPartyCookies}
            label="Block third-party cookies"
            onChange={(v) => onUpdate({ blockThirdPartyCookies: v })}
          />
        ),
      },
      {
        tab: 'Privacy & Security',
        title: 'HTTPS-Only Mode',
        description: 'Upgrade typed domain names to HTTPS automatically.',
        control: (
          <Toggle
            checked={settings.httpsOnlyMode}
            label="HTTPS-Only Mode"
            onChange={(v) => onUpdate({ httpsOnlyMode: v })}
          />
        ),
      },
      {
        tab: 'Privacy & Security',
        title: 'Send "Do Not Track"',
        description: 'Include a Do Not Track request preference.',
        control: (
          <Toggle
            checked={settings.doNotTrack}
            label="Send Do Not Track"
            onChange={(v) => onUpdate({ doNotTrack: v })}
          />
        ),
      },
      {
        tab: 'Downloads',
        title: 'Ask where to save each file',
        description: 'Prompt before downloading files locally.',
        control: (
          <Toggle
            checked={settings.askWhereToSave}
            label="Ask where to save each file"
            onChange={(v) => onUpdate({ askWhereToSave: v })}
          />
        ),
      },
      {
        tab: 'System & Performance',
        title: 'Memory Saver',
        description: 'Reduce footprint of inactive background tabs.',
        control: (
          <Toggle
            checked={settings.memorySaver}
            label="Memory Saver"
            onChange={(v) => onUpdate({ memorySaver: v })}
          />
        ),
      },
      {
        tab: 'System & Performance',
        title: 'Energy Saver',
        description: 'Limit subtle visual transitions when idle.',
        control: (
          <Toggle
            checked={settings.energySaver}
            label="Energy Saver"
            onChange={(v) => onUpdate({ energySaver: v })}
          />
        ),
      },
      {
        tab: 'System & Performance',
        title: 'Hardware acceleration',
        description: 'Use GPU compositing when available.',
        control: (
          <Toggle
            checked={settings.hardwareAcceleration}
            label="Hardware acceleration"
            onChange={(v) => onUpdate({ hardwareAcceleration: v })}
          />
        ),
      },
    ];
    return allItems.filter(
      (item) =>
        item.title.toLowerCase().includes(q) ||
        item.description.toLowerCase().includes(q) ||
        item.tab.toLowerCase().includes(q)
    );
  }, [onUpdate, q, settings]);

  return (
    <div
      className={`flex-1 overflow-y-auto fogser-scroll transition-colors duration-200 ${
        readerTint ? 'bg-[var(--reader-tint-bg)]' : ''
      }`}
    >
      <div className="max-w-[920px] mx-auto px-6 sm:px-10 pt-8 pb-12">
        {/* Top Header */}
        <div className="flex flex-wrap items-center justify-between gap-4 mb-6">
          <h1 className="text-[24px] font-semibold tracking-[-0.02em] text-[var(--text-primary)]">
            Settings
          </h1>
          <div className="relative w-full sm:w-64">
            <Search className="w-3.5 h-3.5 text-[var(--text-muted)] absolute left-3 top-1/2 -translate-y-1/2 pointer-events-none" />
            <input
              type="text"
              value={query}
              onChange={(e) => setQuery(e.target.value)}
              placeholder="Search settings"
              className="w-full h-9 pl-8 pr-3 rounded-[8px] bg-[var(--bg-input)] border border-[var(--border-hairline)] text-[13px] text-[var(--text-primary)] placeholder:text-[var(--text-muted)] outline-none focus:border-[var(--accent)]"
            />
          </div>
        </div>

        {/* Horizontal Sub-tabs */}
        <div className="flex items-center gap-5 overflow-x-auto fogser-scroll border-b border-[var(--border-hairline)] mb-7">
          {TABS.map((tab) => {
            const isActive = !q && activeTab === tab.id;
            return (
              <button
                key={tab.id}
                type="button"
                onClick={() => {
                  setQuery('');
                  setActiveTab(tab.id);
                }}
                className={`pb-3 text-[12.5px] font-medium whitespace-nowrap shrink-0 border-b-2 transition-colors cursor-pointer ${
                  isActive
                    ? 'border-[var(--accent)] text-[var(--text-primary)]'
                    : 'border-transparent text-[var(--text-muted)] hover:text-[var(--text-secondary)]'
                }`}
              >
                {tab.label}
              </button>
            );
          })}
        </div>

        {/* Search Results Mode */}
        {matchesSearch ? (
          matchesSearch.length === 0 ? (
            <div className="rounded-[10px] bg-[var(--bg-surface)] border border-[var(--border-hairline)] py-14 text-center text-[13px] text-[var(--text-muted)]">
              No settings match &ldquo;{query}&rdquo;.
            </div>
          ) : (
            <div className="rounded-[10px] bg-[var(--bg-surface)] border border-[var(--border-hairline)] divide-y divide-[var(--border-hairline)]">
              {matchesSearch.map((item) => (
                <SettingRow
                  key={`${item.tab}-${item.title}`}
                  title={item.title}
                  description={`${item.tab} · ${item.description}`}
                  control={item.control}
                />
              ))}
            </div>
          )
        ) : (
          <>
            {/* Profile Tab */}
            {activeTab === 'profile' && (
              <div className="space-y-4">
                <div className="rounded-[10px] bg-[var(--bg-surface)] border border-[var(--border-hairline)] p-5">
                  <div className="flex flex-wrap items-center justify-between gap-4">
                    <div className="flex items-center gap-4 min-w-0">
                      <div className="w-12 h-12 rounded-full overflow-hidden border border-[var(--border-strong)] bg-[var(--bg-active-tab)] flex items-center justify-center text-[16px] font-semibold text-[var(--text-primary)] shrink-0">
                        {!avatarFailed ? (
                          <img
                            src={USER_AVATAR_PATH}
                            alt={`${settings.userName} avatar`}
                            referrerPolicy="no-referrer"
                            onError={() => setAvatarFailed(true)}
                            className="w-full h-full object-cover"
                          />
                        ) : (
                          <span>{(settings.userName || 'A').charAt(0).toUpperCase()}</span>
                        )}
                      </div>
                      <div className="min-w-0">
                        <div className="text-[16px] font-semibold text-[var(--text-primary)] truncate">
                          {authUser ? authUser.name : settings.userName || 'Alex'}
                        </div>
                        <div className="text-[12px] text-[var(--text-muted)] truncate mt-0.5">
                          {authUser
                            ? `Signed in with ${
                                authUser.provider === 'google'
                                  ? 'Google'
                                  : authUser.provider === 'github'
                                  ? 'GitHub'
                                  : 'Email'
                              } · ${authUser.email}`
                            : `Not signed in · ${settings.userEmail || 'alex@fogser.local'}`}
                        </div>
                      </div>
                    </div>
                    <div className="flex items-center gap-2">
                      {authUser ? (
                        <button
                          type="button"
                          onClick={onSignOut}
                          className={btnClass}
                        >
                          Sign out
                        </button>
                      ) : (
                        <button
                          type="button"
                          onClick={onOpenAuthModal}
                          className="h-8 px-3.5 rounded-[7px] bg-[var(--btn-primary-bg)] hover:bg-[var(--btn-primary-hover)] text-[var(--btn-primary-fg)] text-[12px] font-semibold transition-colors cursor-pointer whitespace-nowrap"
                        >
                          Sign in
                        </button>
                      )}
                      <button
                        type="button"
                        onClick={() => {
                          setDraftName(settings.userName);
                          setDraftEmail(settings.userEmail);
                          setEditingProfile((v) => !v);
                        }}
                        className={btnClass}
                      >
                        {editingProfile ? 'Cancel' : 'Edit Profile'}
                      </button>
                    </div>
                  </div>

                  {editingProfile && (
                    <div className="mt-5 pt-4 border-t border-[var(--border-hairline)] grid sm:grid-cols-[1fr_1fr_auto] gap-3 items-end">
                      <label className="block">
                        <span className="block text-[11px] text-[var(--text-muted)] mb-1">Display name</span>
                        <input
                          type="text"
                          value={draftName}
                          onChange={(e) => setDraftName(e.target.value)}
                          className="w-full h-9 px-3 rounded-[7px] bg-[var(--bg-input)] border border-[var(--border-hairline)] text-[13px] text-[var(--text-primary)] outline-none focus:border-[var(--accent)]"
                        />
                      </label>
                      <label className="block">
                        <span className="block text-[11px] text-[var(--text-muted)] mb-1">Email label</span>
                        <input
                          type="text"
                          value={draftEmail}
                          onChange={(e) => setDraftEmail(e.target.value)}
                          className="w-full h-9 px-3 rounded-[7px] bg-[var(--bg-input)] border border-[var(--border-hairline)] text-[13px] text-[var(--text-primary)] outline-none focus:border-[var(--accent)]"
                        />
                      </label>
                      <button
                        type="button"
                        onClick={() => {
                          onUpdate({
                            userName: draftName.trim() || 'Alex',
                            userEmail: draftEmail.trim() || 'alex@fogser.local',
                          });
                          setEditingProfile(false);
                          onNotify('Profile updated');
                        }}
                        className="h-9 px-4 rounded-[7px] bg-[var(--btn-primary-bg)] text-[var(--btn-primary-fg)] text-[12px] font-semibold hover:bg-[var(--btn-primary-hover)] cursor-pointer"
                      >
                        Save
                      </button>
                    </div>
                  )}
                </div>

                <div className="rounded-[10px] bg-[var(--bg-surface)] border border-[var(--border-hairline)] divide-y divide-[var(--border-hairline)]">
                  <SettingRow
                    title="Passwords & Autofill"
                    description="Offer to save passwords when signing in to supported pages."
                    control={
                      <Toggle
                        checked={settings.offerSavePasswords}
                        label="Offer to save passwords"
                        onChange={(v) => onUpdate({ offerSavePasswords: v })}
                      />
                    }
                  />
                </div>
              </div>
            )}

            {/* General Tab */}
            {activeTab === 'general' && (
              <div className="rounded-[10px] bg-[var(--bg-surface)] border border-[var(--border-hairline)] divide-y divide-[var(--border-hairline)]">
                <SettingRow
                  title="On startup"
                  description="Choose what Fogser shows when you open it."
                  control={
                    <select
                      value={settings.startupBehavior}
                      onChange={(e) =>
                        onUpdate({ startupBehavior: e.target.value as StartupBehavior })
                      }
                      className={selectClass}
                    >
                      <option value="newtab">Open the New Tab page</option>
                      <option value="restore">Continue where you left off</option>
                    </select>
                  }
                />
                <SettingRow
                  title="Default browser"
                  description="Fogser is running as a web browser shell in this window."
                  control={
                    <span className="text-[12px] text-[var(--text-muted)]">Web preview mode</span>
                  }
                />
                <SettingRow
                  title="Language"
                  description="Preferred language for menus and internal pages."
                  control={
                    <select
                      value={settings.language}
                      onChange={(e) => onUpdate({ language: e.target.value })}
                      className={selectClass}
                    >
                      <option value="English (US)">English (US)</option>
                      <option value="Bahasa Indonesia">Bahasa Indonesia</option>
                    </select>
                  }
                />
                <SettingRow
                  title="Check spelling while typing"
                  description="Highlight spelling mistakes inside text fields."
                  control={
                    <Toggle
                      checked={settings.checkSpelling}
                      label="Check spelling while typing"
                      onChange={(v) => onUpdate({ checkSpelling: v })}
                    />
                  }
                />
                <SettingRow
                  title="Keyboard shortcut hint"
                  description="Show subtle shortcut keys at the bottom-left of New Tab."
                  control={
                    <Toggle
                      checked={settings.showKeyboardHint}
                      label="Keyboard shortcut hint"
                      onChange={(v) => onUpdate({ showKeyboardHint: v })}
                    />
                  }
                />
              </div>
            )}

            {/* Appearance Tab */}
            {activeTab === 'appearance' && (
              <div className="space-y-4">
                <div className="rounded-[10px] bg-[var(--bg-surface)] border border-[var(--border-hairline)] divide-y divide-[var(--border-hairline)]">
                  <SettingRow
                    title="Theme mode"
                    description="Choose Dark, Light, or follow your operating system preference."
                    control={
                      <div className="flex items-center gap-1 p-1 rounded-[8px] bg-[var(--bg-input)] border border-[var(--border-hairline)]">
                        {(['dark', 'light', 'system'] as ThemeMode[]).map((mode) => (
                          <button
                            key={mode}
                            type="button"
                            onClick={() => {
                              const nextIsLight =
                                mode === 'light' ||
                                (mode === 'system' &&
                                  !window.matchMedia('(prefers-color-scheme: dark)').matches);
                              onUpdate({
                                themeMode: mode,
                                themeTone: nextIsLight ? 'paper' : 'carbon',
                              });
                            }}
                            className={`px-3 py-1 rounded-[6px] text-[12px] font-medium capitalize transition-colors cursor-pointer whitespace-nowrap ${
                              settings.themeMode === mode
                                ? 'bg-[var(--bg-surface)] text-[var(--text-primary)] shadow-sm'
                                : 'text-[var(--text-muted)] hover:text-[var(--text-primary)]'
                            }`}
                          >
                            {mode}
                          </button>
                        ))}
                      </div>
                    }
                  />
                  <SettingRow
                    title="Surface theme"
                    description="Subtle background palette matched to your current mode."
                    control={
                      <select
                        value={settings.themeTone}
                        onChange={(e) => onUpdate({ themeTone: e.target.value as ThemeTone })}
                        className={selectClass}
                      >
                        {settings.themeMode === 'light' ? (
                          <>
                            <option value="paper">Pure Light</option>
                            <option value="alabaster">Alabaster</option>
                            <option value="stone">Warm Stone</option>
                          </>
                        ) : settings.themeMode === 'dark' ? (
                          <>
                            <option value="carbon">Dark Carbon</option>
                            <option value="obsidian">Obsidian</option>
                            <option value="slate">Matte Slate</option>
                            <option value="midnight">Midnight Blue</option>
                          </>
                        ) : (
                          <>
                            <option value="carbon">Dark Carbon</option>
                            <option value="obsidian">Obsidian</option>
                            <option value="slate">Matte Slate</option>
                            <option value="midnight">Midnight Blue</option>
                            <option value="paper">Pure Light</option>
                            <option value="alabaster">Alabaster</option>
                            <option value="stone">Warm Stone</option>
                          </>
                        )}
                      </select>
                    }
                  />
                  <SettingRow
                    title="Accent color"
                    description="Highlight color for toggles, focus borders, and active tabs."
                    control={
                      <div className="flex items-center gap-2">
                        {(
                          [
                            ['default', '#71717a', 'Neutral'],
                            ['blue', '#3b82f6', 'Blue'],
                            ['emerald', '#10b981', 'Emerald'],
                            ['indigo', '#6366f1', 'Indigo'],
                            ['amber', '#d97706', 'Amber'],
                            ['rose', '#e11d48', 'Rose'],
                          ] as Array<[AccentColor, string, string]>
                        ).map(([id, hex, label]) => (
                          <button
                            key={id}
                            type="button"
                            onClick={() => onUpdate({ accentColor: id })}
                            title={label}
                            aria-label={`Accent ${label}`}
                            className={`w-6 h-6 rounded-full transition-transform cursor-pointer ${
                              settings.accentColor === id
                                ? 'scale-110 ring-2 ring-offset-2 ring-offset-[var(--bg-surface)] ring-[var(--text-primary)]'
                                : 'opacity-80 hover:opacity-100'
                            }`}
                            style={{ backgroundColor: hex }}
                          />
                        ))}
                      </div>
                    }
                  />
                </div>

                <div className="rounded-[10px] bg-[var(--bg-surface)] border border-[var(--border-hairline)] divide-y divide-[var(--border-hairline)]">
                  <SettingRow
                    title="Font family"
                    description="Typography used across the Fogser browser interface."
                    control={
                      <select
                        value={settings.fontFamily}
                        onChange={(e) =>
                          onUpdate({ fontFamily: e.target.value as FontFamilyOption })
                        }
                        className={selectClass}
                      >
                        <option value="sans">Plus Jakarta Sans</option>
                        <option value="system">System UI</option>
                        <option value="serif">Serif (Georgia)</option>
                        <option value="mono">Monospace</option>
                      </select>
                    }
                  />
                  <SettingRow
                    title="Font size"
                    description="Adjust interface text scale."
                    control={
                      <select
                        value={settings.fontSize}
                        onChange={(e) =>
                          onUpdate({ fontSize: e.target.value as FontSizeOption })
                        }
                        className={selectClass}
                      >
                        <option value="small">Small</option>
                        <option value="medium">Medium (Recommended)</option>
                        <option value="large">Large</option>
                        <option value="xlarge">Very large</option>
                      </select>
                    }
                  />
                  <SettingRow
                    title="Page zoom"
                    description="Default zoom level applied to newly opened tabs."
                    control={
                      <select
                        value={settings.defaultPageZoom}
                        onChange={(e) =>
                          onUpdate({ defaultPageZoom: Number(e.target.value) })
                        }
                        className={selectClass}
                      >
                        <option value={80}>80%</option>
                        <option value={90}>90%</option>
                        <option value={100}>100%</option>
                        <option value={110}>110%</option>
                        <option value={125}>125%</option>
                      </select>
                    }
                  />
                </div>

                <div className="rounded-[10px] bg-[var(--bg-surface)] border border-[var(--border-hairline)] divide-y divide-[var(--border-hairline)]">
                  <SettingRow
                    title="Show Home button"
                    description="Display the Home icon beside Reload in the toolbar."
                    control={
                      <Toggle
                        checked={settings.showHomeButton}
                        label="Show Home button"
                        onChange={(v) => onUpdate({ showHomeButton: v })}
                      />
                    }
                  />
                  <SettingRow
                    title="Show bookmarks bar"
                    description="Display a compact bar under the address bar for Bookmarks Bar items."
                    control={
                      <Toggle
                        checked={settings.showBookmarksBar}
                        label="Show bookmarks bar"
                        onChange={(v) => onUpdate({ showBookmarksBar: v })}
                      />
                    }
                  />
                  <SettingRow
                    title="Show Extensions shortcut in toolbar"
                    description="Keep the puzzle icon visible next to Downloads."
                    control={
                      <Toggle
                        checked={settings.showToolbarExtensions}
                        label="Show Extensions shortcut"
                        onChange={(v) => onUpdate({ showToolbarExtensions: v })}
                      />
                    }
                  />
                  <SettingRow
                    title="Show Downloads shortcut in toolbar"
                    description="Keep the Downloads arrow visible next to your profile avatar."
                    control={
                      <Toggle
                        checked={settings.showToolbarDownloads}
                        label="Show Downloads shortcut"
                        onChange={(v) => onUpdate({ showToolbarDownloads: v })}
                      />
                    }
                  />
                  <SettingRow
                    title="Always show full URLs"
                    description="Display full https:// protocol and path in the address bar."
                    control={
                      <Toggle
                        checked={settings.showFullUrl}
                        label="Always show full URLs"
                        onChange={(v) => onUpdate({ showFullUrl: v })}
                      />
                    }
                  />
                </div>

                <div className="rounded-[10px] bg-[var(--bg-surface)] border border-[var(--border-hairline)] divide-y divide-[var(--border-hairline)]">
                  <SettingRow
                    title="Sidebar position"
                    description="Place vertical tabs on the left or right side of the window."
                    control={
                      <select
                        value={settings.sidebarPosition}
                        onChange={(e) =>
                          onUpdate({ sidebarPosition: e.target.value as SidebarPosition })
                        }
                        className={selectClass}
                      >
                        <option value="left">Left</option>
                        <option value="right">Right</option>
                      </select>
                    }
                  />
                  <SettingRow
                    title="Compact mode"
                    description="Reduce toolbar and tab height for more vertical viewport space."
                    control={
                      <Toggle
                        checked={settings.compactMode}
                        label="Compact mode"
                        onChange={(v) => onUpdate({ compactMode: v })}
                      />
                    }
                  />
                  <SettingRow
                    title="Tab close buttons"
                    description="Choose when the close button (×) appears on sidebar tabs."
                    control={
                      <select
                        value={settings.tabCloseBehavior}
                        onChange={(e) =>
                          onUpdate({ tabCloseBehavior: e.target.value as TabCloseBehavior })
                        }
                        className={selectClass}
                      >
                        <option value="active">Active tab only</option>
                        <option value="hover">On hover</option>
                        <option value="always">Always show</option>
                      </select>
                    }
                  />
                  <SettingRow
                    title="Framed window mode"
                    description="Show desktop margin and rounded edges around the browser."
                    control={
                      <Toggle
                        checked={settings.windowFramed}
                        label="Framed window mode"
                        onChange={(v) => onUpdate({ windowFramed: v })}
                      />
                    }
                  />
                  <SettingRow
                    title="Reset theme to default"
                    description="Restore default Dark Carbon theme, accent, fonts, and toolbar."
                    control={
                      <button
                        type="button"
                        onClick={() => {
                          onUpdate({
                            themeMode: 'dark',
                            themeTone: 'carbon',
                            accentColor: 'default',
                            fontFamily: 'sans',
                            fontSize: 'medium',
                            defaultPageZoom: 100,
                            showHomeButton: true,
                            showBookmarksBar: false,
                            showToolbarExtensions: true,
                            showToolbarDownloads: true,
                            showFullUrl: true,
                            compactMode: false,
                            tabCloseBehavior: 'active',
                            sidebarPosition: 'left',
                            windowFramed: true,
                          });
                          onNotify('Appearance reset to default');
                        }}
                        className={btnClass}
                      >
                        Reset to default
                      </button>
                    }
                  />
                </div>
              </div>
            )}

            {/* Search Engine Tab */}
            {activeTab === 'search' && (
              <div className="rounded-[10px] bg-[var(--bg-surface)] border border-[var(--border-hairline)] divide-y divide-[var(--border-hairline)]">
                <SettingRow
                  title="Default search engine"
                  description="Used when entering search queries in the address bar."
                  control={
                    <select
                      value={settings.searchEngine}
                      onChange={(e) =>
                        onUpdate({ searchEngine: e.target.value as SearchEngine })
                      }
                      className={selectClass}
                    >
                      <option value="fogser">Fogser Search</option>
                      <option value="duckduckgo">DuckDuckGo</option>
                      <option value="google">Google</option>
                      <option value="bing">Bing</option>
                    </select>
                  }
                />
                <SettingRow
                  title="Show search suggestions"
                  description="Suggest matching internal pages and bookmarks while typing."
                  control={
                    <Toggle
                      checked={settings.showSearchSuggestions}
                      label="Show search suggestions"
                      onChange={(v) => onUpdate({ showSearchSuggestions: v })}
                    />
                  }
                />
                <SettingRow
                  title="Address bar search shortcuts"
                  description="Allow fogser:// shortcuts like fogser://history and fogser://settings."
                  control={
                    <Toggle
                      checked={settings.addressBarShortcuts}
                      label="Address bar search shortcuts"
                      onChange={(v) => onUpdate({ addressBarShortcuts: v })}
                    />
                  }
                />
              </div>
            )}

            {/* Privacy & Security Tab */}
            {activeTab === 'privacy' && (
              <div className="rounded-[10px] bg-[var(--bg-surface)] border border-[var(--border-hairline)] divide-y divide-[var(--border-hairline)]">
                <SettingRow
                  title="Block third-party cookies"
                  description="Apply stricter isolation for embedded web frames."
                  control={
                    <Toggle
                      checked={settings.blockThirdPartyCookies}
                      label="Block third-party cookies"
                      onChange={(v) => onUpdate({ blockThirdPartyCookies: v })}
                    />
                  }
                />
                <SettingRow
                  title="HTTPS-Only Mode"
                  description="Always upgrade typed domain names to secure https:// URLs."
                  control={
                    <Toggle
                      checked={settings.httpsOnlyMode}
                      label="HTTPS-Only Mode"
                      onChange={(v) => onUpdate({ httpsOnlyMode: v })}
                    />
                  }
                />
                <SettingRow
                  title="Send &ldquo;Do Not Track&rdquo;"
                  description="Send a privacy preference header where supported."
                  control={
                    <Toggle
                      checked={settings.doNotTrack}
                      label="Send Do Not Track"
                      onChange={(v) => onUpdate({ doNotTrack: v })}
                    />
                  }
                />
                <SettingRow
                  title="Clear browsing data on exit"
                  description="Automatically clear history when closing the window."
                  control={
                    <Toggle
                      checked={settings.clearDataOnExit}
                      label="Clear browsing data on exit"
                      onChange={(v) => onUpdate({ clearDataOnExit: v })}
                    />
                  }
                />
                <SettingRow
                  title="Clear browsing data"
                  description="Delete saved history, downloads, and temporary state."
                  control={
                    <button
                      type="button"
                      onClick={onClearBrowsingData}
                      className="h-8 px-3.5 rounded-[7px] border border-red-500/35 bg-red-500/10 hover:bg-red-500/20 text-[12px] font-medium text-red-600 dark:text-red-300 transition-colors cursor-pointer whitespace-nowrap"
                    >
                      Clear browsing data
                    </button>
                  }
                />
              </div>
            )}

            {/* Downloads Tab */}
            {activeTab === 'downloads' && (
              <div className="rounded-[10px] bg-[var(--bg-surface)] border border-[var(--border-hairline)] divide-y divide-[var(--border-hairline)]">
                <SettingRow
                  title="Download location"
                  description={`Default folder label: ~/${settings.downloadLocation}`}
                  control={
                    editingLocation ? (
                      <div className="flex items-center gap-2">
                        <input
                          type="text"
                          value={draftLocation}
                          onChange={(e) => setDraftLocation(e.target.value)}
                          className="w-40 h-8 px-2.5 rounded-[7px] bg-[var(--bg-input)] border border-[var(--border-hairline)] text-[12px] text-[var(--text-primary)] outline-none"
                        />
                        <button
                          type="button"
                          onClick={() => {
                            onUpdate({ downloadLocation: draftLocation.trim() || 'Downloads' });
                            setEditingLocation(false);
                            onNotify('Download location updated');
                          }}
                          className="h-8 px-3 rounded-[7px] bg-[var(--btn-primary-bg)] text-[var(--btn-primary-fg)] text-[12px] font-semibold cursor-pointer"
                        >
                          Save
                        </button>
                      </div>
                    ) : (
                      <button
                        type="button"
                        onClick={() => {
                          setDraftLocation(settings.downloadLocation);
                          setEditingLocation(true);
                        }}
                        className={btnClass}
                      >
                        Change
                      </button>
                    )
                  }
                />
                <SettingRow
                  title="Ask where to save each file"
                  description="Confirm destination before saving downloaded files."
                  control={
                    <Toggle
                      checked={settings.askWhereToSave}
                      label="Ask where to save each file"
                      onChange={(v) => onUpdate({ askWhereToSave: v })}
                    />
                  }
                />
                <SettingRow
                  title="Show downloads panel when finished"
                  description="Display a notification when a download completes."
                  control={
                    <Toggle
                      checked={settings.showDownloadsWhenFinished}
                      label="Show downloads panel when finished"
                      onChange={(v) => onUpdate({ showDownloadsWhenFinished: v })}
                    />
                  }
                />
              </div>
            )}

            {/* System & Performance Tab */}
            {activeTab === 'system' && (
              <div className="rounded-[10px] bg-[var(--bg-surface)] border border-[var(--border-hairline)] divide-y divide-[var(--border-hairline)]">
                <SettingRow
                  title="Memory Saver"
                  description="Keep inactive tabs lightweight in browser state."
                  control={
                    <Toggle
                      checked={settings.memorySaver}
                      label="Memory Saver"
                      onChange={(v) => onUpdate({ memorySaver: v })}
                    />
                  }
                />
                <SettingRow
                  title="Energy Saver"
                  description="Limit background visual effects when running on battery."
                  control={
                    <Toggle
                      checked={settings.energySaver}
                      label="Energy Saver"
                      onChange={(v) => onUpdate({ energySaver: v })}
                    />
                  }
                />
                <SettingRow
                  title="Hardware acceleration"
                  description="Use GPU acceleration for smooth compositor animations."
                  control={
                    <Toggle
                      checked={settings.hardwareAcceleration}
                      label="Hardware acceleration"
                      onChange={(v) => onUpdate({ hardwareAcceleration: v })}
                    />
                  }
                />
                <SettingRow
                  title="Continue running background apps when closed"
                  description="Retain local notes and open tabs after minimizing."
                  control={
                    <Toggle
                      checked={settings.continueBackgroundApps}
                      label="Continue running background apps"
                      onChange={(v) => onUpdate({ continueBackgroundApps: v })}
                    />
                  }
                />
              </div>
            )}

            {/* About Fogser Tab */}
            {activeTab === 'about' && (
              <div className="rounded-[10px] bg-[var(--bg-surface)] border border-[var(--border-hairline)] px-6 py-12 flex flex-col items-center text-center">
                <div className="flex items-center gap-3 text-[var(--text-primary)]">
                  <FogserLogo className="w-8 h-8" />
                  <span className="text-[28px] font-semibold tracking-[-0.025em]">
                    Fogser
                  </span>
                </div>
                <p className="text-[13px] font-medium text-[var(--text-secondary)] mt-3">
                  Fogser Browser v1.4.2 (Official Build) 64-bit
                </p>
                <p className="text-[12.5px] text-[var(--text-muted)] mt-1">
                  Fogser is up to date · Default search engine: Fogser Search
                </p>
                <div className="flex flex-wrap items-center justify-center gap-2.5 mt-7">
                  <button
                    type="button"
                    onClick={() => onNotify('Fogser is up to date (v1.4.2)')}
                    className="h-9 px-4 rounded-[8px] bg-[var(--bg-control)] hover:bg-[var(--bg-control-hover)] border border-[var(--border-hairline)] text-[12.5px] font-medium text-[var(--text-primary)] inline-flex items-center gap-2 transition-colors cursor-pointer"
                  >
                    <span>Check for updates</span>
                  </button>
                  <button
                    type="button"
                    onClick={onResetAll}
                    className="h-9 px-4 rounded-[8px] border border-[var(--border-hairline)] hover:bg-[var(--bg-hover)] text-[12.5px] font-medium text-[var(--text-secondary)] inline-flex items-center gap-2 transition-colors cursor-pointer"
                  >
                    <RotateCcw className="w-3.5 h-3.5" />
                    <span>Reset settings to default</span>
                  </button>
                </div>
              </div>
            )}
          </>
        )}
      </div>
    </div>
  );
}
