use std::collections::HashMap;

use serde::{Deserialize, Serialize};

/// Embedded lightweight EasyList / uBlock / tracker rules compiled into the Fogser binary.
const FILTER_RULES: &[&str] = &[
    // Google Ads & DoubleClick
    "||doubleclick.net^",
    "||g.doubleclick.net^",
    "||ad.doubleclick.net^",
    "||static.doubleclick.net^",
    "||stats.g.doubleclick.net^",
    "||googlesyndication.com^",
    "||pagead2.googlesyndication.com^",
    "||tpc.googlesyndication.com^",
    "||googleadservices.com^",
    "||googletagservices.com^",
    "||adservice.google.com^",
    "||adservice.google.co.id^",
    // Analytics & Cross-site Trackers
    "||google-analytics.com^",
    "||ssl.google-analytics.com^",
    "||analytics.google.com^",
    "||googletagmanager.com^",
    "||scorecardresearch.com^",
    "||quantserve.com^",
    "||hotjar.com^",
    "||static.hotjar.com^",
    "||mixpanel.com^",
    "||amplitude.com^",
    "||segment.io^",
    "||cdn.segment.com^",
    "||connect.facebook.net^",
    "||pixel.facebook.com^",
    "||ads-twitter.com^",
    "||analytics.twitter.com^",
    "||bat.bing.com^",
    "||clarity.ms^",
    // Ad Networks & Pop-ups
    "||adnxs.com^",
    "||popads.net^",
    "||popcash.net^",
    "||propellerads.com^",
    "||adsterra.com^",
    "||exoclick.com^",
    "||clickadu.com^",
    "||juicyads.com^",
    "||taboola.com^",
    "||cdn.taboola.com^",
    "||outbrain.com^",
    "||widgets.outbrain.com^",
    "||criteo.com^",
    "||criteo.net^",
    "||rubiconproject.com^",
    "||pubmatic.com^",
    "||openx.net^",
    "||casalemedia.com^",
    "||mgid.com^",
    "||revcontent.com^",
    "||adroll.com^",
    "||advertising.com^",
    "||adcolony.com^",
    "||applovin.com^",
    "||unityads.unity3d.com^",
    "||chartboost.com^",
    "||moatads.com^",
    "||amazon-adsystem.com^",
    "||media.net^",
    "||zedo.com^",
    "||bidswitch.net^",
    "||smartadserver.com^",
    "||yieldmo.com^",
    "||adsrvr.org^",
    "||bluekai.com^",
    "||demdex.net^",
    "||krxd.net^",
    "||lijit.com^",
    "||mathtag.com^",
    "||rlcdn.com^",
    "||sharethrough.com^",
    "||spotxchange.com^",
    "||triplelift.com^",
    "||turn.com^",
    "||2mdn.net^",
    "||adform.net^",
    "||admob.com^",
    "||appnexus.com^",
    "||inmobi.com^",
    "||ironsrc.com^",
    "||serving-sys.com^",
    "||teads.tv^",
    // Regional & Southeast Asia Ad Networks
    "||adplus.co.id^",
    "||innity.com^",
    "||innity.net^",
    "||admicro.vn^",
    // YouTube Ad Endpoints
    "||youtube.com/api/stats/ads^",
    "||youtube.com/pagead/^",
    "||youtube.com/ptracking^",
    "||youtube.com/get_midroll_info^",
    "||m.youtube.com/api/stats/ads^",
];

#[derive(Clone, Debug, Serialize, Deserialize)]
pub struct ShieldConfig {
    pub shield_enabled: bool,
    pub block_ads: bool,
    pub block_youtube_ads: bool,
    pub block_cookies: bool,
}

impl Default for ShieldConfig {
    fn default() -> Self {
        Self {
            shield_enabled: true,
            block_ads: true,
            block_youtube_ads: true,
            block_cookies: true,
        }
    }
}

#[derive(Clone, Debug)]
struct FilterRule {
    host: &'static str,
    path_prefix: Option<&'static str>,
}

impl FilterRule {
    fn parse(raw: &'static str) -> Option<Self> {
        let trimmed = raw.trim();
        let body = trimmed.strip_prefix("||")?.trim_end_matches('^');
        if body.is_empty() {
            return None;
        }
        if let Some(idx) = body.find('/') {
            let (host, path) = body.split_at(idx);
            if host.is_empty() {
                return None;
            }
            Some(Self {
                host,
                path_prefix: Some(path),
            })
        } else {
            Some(Self {
                host: body,
                path_prefix: None,
            })
        }
    }

    fn matches(&self, host: &str, path_and_query: &str) -> bool {
        let host_matched = host == self.host
            || (host.len() > self.host.len()
                && host.ends_with(self.host)
                && host.as_bytes()[host.len() - self.host.len() - 1] == b'.');
        if !host_matched {
            return false;
        }
        match self.path_prefix {
            Some(prefix) => path_and_query.starts_with(prefix),
            None => true,
        }
    }
}

fn split_url_host_and_path(url: &str) -> Option<(String, String)> {
    let lower = url.trim().to_ascii_lowercase();
    let without_scheme = lower
        .strip_prefix("https://")
        .or_else(|| lower.strip_prefix("http://"))?;
    let (authority, path_and_query) = match without_scheme.find(['/', '?', '#']) {
        Some(idx) => {
            let (a, rest) = without_scheme.split_at(idx);
            if rest.starts_with('/') {
                (a, rest)
            } else {
                (a, "/")
            }
        }
        None => (without_scheme, "/"),
    };
    let host_port = authority.rsplit('@').next().unwrap_or(authority);
    let host = host_port
        .split(':')
        .next()
        .unwrap_or(host_port)
        .trim_end_matches('.');
    if host.is_empty() {
        return None;
    }
    Some((host.to_string(), path_and_query.to_string()))
}

/// Core Fogser Shield state using a zero-dependency pure-Rust EasyList host/path matcher.
pub struct FogserShield {
    rules: Vec<FilterRule>,
    pub config: ShieldConfig,
    pub active_tab_id: String,
    blocked_per_tab: HashMap<String, u64>,
}

impl FogserShield {
    pub fn new() -> Self {
        let rules = FILTER_RULES
            .iter()
            .copied()
            .filter_map(FilterRule::parse)
            .collect();
        Self {
            rules,
            config: ShieldConfig::default(),
            active_tab_id: String::from("default"),
            blocked_per_tab: HashMap::new(),
        }
    }

    pub fn update_config(&mut self, next: ShieldConfig) {
        self.config = next;
    }

    pub fn set_active_tab(&mut self, tab_id: String) {
        if !tab_id.trim().is_empty() {
            self.active_tab_id = tab_id;
        }
    }

    /// Evaluates whether a navigation or subresource URL matches any embedded ad/tracker rule.
    pub fn should_block_url(&self, url: &str, _source_url: &str, _request_type: &str) -> bool {
        if !self.config.shield_enabled || !self.config.block_ads {
            return false;
        }
        let Some((host, path_and_query)) = split_url_host_and_path(url) else {
            return false;
        };
        if !self.config.block_youtube_ads
            && (host == "youtube.com" || host.ends_with(".youtube.com"))
        {
            return false;
        }
        self.rules
            .iter()
            .any(|rule| rule.matches(&host, &path_and_query))
    }

    pub fn record_blocked(&mut self, tab_id: Option<&str>) -> (String, u64) {
        let key = tab_id
            .filter(|id| !id.trim().is_empty())
            .unwrap_or(&self.active_tab_id)
            .to_string();
        let entry = self.blocked_per_tab.entry(key.clone()).or_insert(0);
        *entry = entry.saturating_add(1);
        (key, *entry)
    }

    pub fn reset_tab(&mut self, tab_id: &str) -> u64 {
        self.blocked_per_tab.insert(tab_id.to_string(), 0);
        0
    }

    pub fn apply_config_script(&self) -> String {
        let cfg_json = serde_json::to_string(&self.config).unwrap_or_else(|_| {
            String::from(
                r#"{"shield_enabled":true,"block_ads":true,"block_youtube_ads":true,"block_cookies":true}"#,
            )
        });
        format!(
            "window.__FOGSER_SHIELD_CONFIG__ = {cfg_json}; if (typeof window.__fogserApplyShieldConfig === 'function') {{ window.__fogserApplyShieldConfig({cfg_json}); }}"
        )
    }
}

/// Content-script injected into the native child `wry::WebView`.
/// Handles SPA URL syncing, JS fetch/XHR ad interception, cosmetic ad cleaning,
/// YouTube ad-skipping/muting, and cookie consent pop-up dismissal.
pub const CONTENT_SHIELD_BOOTSTRAP_JS: &str = r#"
(() => {
  if (window.__fogserShieldInstalled) return;
  window.__fogserShieldInstalled = true;

  const postToHost = (payload) => {
    try {
      if (window.ipc && typeof window.ipc.postMessage === 'function') {
        window.ipc.postMessage(JSON.stringify(payload));
      }
    } catch (_) {}
  };

  // --- 1. SPA URL Observer (keeps desktop address bar synced on pushState searches) ---
  const isTopFrame = (() => {
    try {
      return window.self === window.top;
    } catch (_) {
      return false;
    }
  })();
  let lastUrl = '';
  const notifyUrl = () => {
    if (!isTopFrame) return;
    try {
      const current = String(window.location.href || '');
      if (!current || current === 'about:blank' || current === lastUrl) return;
      lastUrl = current;
      postToHost({ cmd: 'url_changed', url: current });
    } catch (_) {}
  };
  if (isTopFrame) {
    const wrapHistory = (fn) => function (...args) {
      const res = fn.apply(this, args);
      notifyUrl();
      return res;
    };
    history.pushState = wrapHistory(history.pushState);
    history.replaceState = wrapHistory(history.replaceState);
    window.addEventListener('popstate', notifyUrl);
    window.addEventListener('hashchange', notifyUrl);
    window.addEventListener('DOMContentLoaded', notifyUrl);
  }

  // --- 2. Fogser Shield Runtime Config ---
  const defaultCfg = {
    shield_enabled: true,
    block_ads: true,
    block_youtube_ads: true,
    block_cookies: true,
  };
  let config = Object.assign({}, defaultCfg, window.__FOGSER_SHIELD_CONFIG__ || {});

  const AD_HOSTS = [
    'doubleclick.net',
    'googlesyndication.com',
    'googleadservices.com',
    'googletagservices.com',
    'google-analytics.com',
    'googletagmanager.com',
    'adservice.google.com',
    'taboola.com',
    'outbrain.com',
    'adnxs.com',
    'popads.net',
    'popcash.net',
    'propellerads.com',
    'adsterra.com',
    'exoclick.com',
    'criteo.com',
    'criteo.net',
    'rubiconproject.com',
    'pubmatic.com',
    'openx.net',
    'amazon-adsystem.com',
    'scorecardresearch.com',
    'hotjar.com',
    'mgid.com',
    'revcontent.com',
    'adroll.com',
    'moatads.com',
    'adsrvr.org',
    'adplus.co.id',
    'innity.com',
  ];

  const AD_PATH_HINTS = [
    'youtube.com/api/stats/ads',
    'youtube.com/pagead/',
    'youtube.com/ptracking',
    'youtube.com/get_midroll_info',
  ];

  const reportBlocked = () => {
    postToHost({ cmd: 'ad_blocked' });
  };

  const isAdRequestUrl = (rawUrl) => {
    if (!config.shield_enabled || !config.block_ads || !rawUrl) return false;
    try {
      const parsed = new URL(String(rawUrl), window.location.href);
      const host = parsed.hostname.toLowerCase();
      const full = parsed.href.toLowerCase();
      if (AD_HOSTS.some((d) => host === d || host.endsWith('.' + d))) {
        return true;
      }
      if (AD_PATH_HINTS.some((hint) => full.includes(hint))) {
        return true;
      }
    } catch (_) {
      return false;
    }
    return false;
  };

  // --- 3. Network Request Interceptor (fetch & XMLHttpRequest) ---
  if (typeof window.fetch === 'function') {
    const origFetch = window.fetch.bind(window);
    window.fetch = function (input, init) {
      const targetUrl = typeof input === 'string' ? input : (input && input.url) || '';
      if (isAdRequestUrl(targetUrl)) {
        reportBlocked();
        return Promise.resolve(new Response('', { status: 204, statusText: 'Blocked by Fogser Shield' }));
      }
      return origFetch(input, init);
    };
  }

  if (typeof window.XMLHttpRequest === 'function') {
    const origOpen = XMLHttpRequest.prototype.open;
    const origSend = XMLHttpRequest.prototype.send;
    XMLHttpRequest.prototype.open = function (method, url, ...rest) {
      this.__fogserBlocked = isAdRequestUrl(url);
      return origOpen.call(this, method, url, ...rest);
    };
    XMLHttpRequest.prototype.send = function (body) {
      if (this.__fogserBlocked) {
        reportBlocked();
        try { this.abort(); } catch (_) {}
        return;
      }
      return origSend.call(this, body);
    };
  }

  // --- 4. Cosmetic Filter CSS & DOM Cleaner ---
  const COSMETIC_STYLE_ID = 'fogser-shield-cosmetic-css';
  const COSMETIC_SELECTORS = [
    '.adsbygoogle',
    'ins.adsbygoogle',
    '[data-ad-slot]',
    '[id^="google_ads"]',
    '[id^="div-gpt-ad"]',
    'iframe[src*="ads"]',
    'iframe[src*="doubleclick"]',
    'iframe[src*="googlesyndication"]',
    '.taboola-widget',
    '.OUTBRAIN',
    '[data-testid="ad-slot"]',
  ];

  const COOKIE_STYLE_ID = 'fogser-shield-cookie-css';
  const COOKIE_SELECTORS = [
    '#onetrust-banner-sdk',
    '.onetrust-pc-dark-filter',
    '.cc-window',
    '[class*="cookie-banner" i]',
    '[id*="cookie-consent" i]',
    '[class*="cookie-consent" i]',
    '[id*="cookie-banner" i]',
    '[id*="gdpr-banner" i]',
    '[class*="gdpr-banner" i]',
    '[id*="CybotCookiebotDialog"]',
    '#cookie-law-info-bar',
  ];

  const syncStyles = () => {
    const root = document.head || document.documentElement;
    if (!root) return;

    const existingAdStyle = document.getElementById(COSMETIC_STYLE_ID);
    if (config.shield_enabled && config.block_ads) {
      if (!existingAdStyle) {
        const s = document.createElement('style');
        s.id = COSMETIC_STYLE_ID;
        s.textContent = COSMETIC_SELECTORS.join(',\n') + ' { display: none !important; visibility: hidden !important; height: 0 !important; min-height: 0 !important; }';
        root.appendChild(s);
      }
    } else if (existingAdStyle) {
      existingAdStyle.remove();
    }

    const existingCookieStyle = document.getElementById(COOKIE_STYLE_ID);
    if (config.shield_enabled && config.block_cookies) {
      if (!existingCookieStyle) {
        const s = document.createElement('style');
        s.id = COOKIE_STYLE_ID;
        s.textContent = COOKIE_SELECTORS.join(',\n') + ' { display: none !important; opacity: 0 !important; pointer-events: none !important; }';
        root.appendChild(s);
      }
    } else if (existingCookieStyle) {
      existingCookieStyle.remove();
    }
  };

  const cleanAdsAndCookies = () => {
    if (!config.shield_enabled) return;

    if (config.block_ads && document.body) {
      for (const sel of COSMETIC_SELECTORS) {
        const nodes = document.querySelectorAll(sel);
        for (const node of nodes) {
          if (node.dataset && node.dataset.fogserBlocked === '1') continue;
          if (node.dataset) node.dataset.fogserBlocked = '1';
          node.style.setProperty('display', 'none', 'important');
          node.remove();
          reportBlocked();
        }
      }
    }

    if (config.block_cookies && document.body) {
      let dismissed = false;
      for (const sel of COOKIE_SELECTORS) {
        const nodes = document.querySelectorAll(sel);
        for (const node of nodes) {
          if (node.dataset && node.dataset.fogserCookieHidden === '1') continue;
          if (node.dataset) node.dataset.fogserCookieHidden = '1';
          node.style.setProperty('display', 'none', 'important');
          dismissed = true;
          reportBlocked();
        }
      }

      // Also catch large floating [aria-label*="cookie" i] overlays without hiding normal links.
      const ariaCookies = document.querySelectorAll('div[aria-label*="cookie" i], section[aria-label*="cookie" i], aside[aria-label*="cookie" i], [role="dialog"][aria-label*="cookie" i]');
      for (const el of ariaCookies) {
        if (el.dataset && el.dataset.fogserCookieHidden === '1') continue;
        const style = window.getComputedStyle(el);
        if (style.position === 'fixed' || style.position === 'sticky' || el.getAttribute('role') === 'dialog') {
          if (el.dataset) el.dataset.fogserCookieHidden = '1';
          el.style.setProperty('display', 'none', 'important');
          dismissed = true;
          reportBlocked();
        }
      }

      if (dismissed || (document.body.style && document.body.style.overflow === 'hidden')) {
        if (document.body.classList.contains('ot-overflow-hidden') || document.body.style.overflow === 'hidden') {
          document.body.style.setProperty('overflow', 'auto', 'important');
        }
        if (document.documentElement.style && document.documentElement.style.overflow === 'hidden') {
          document.documentElement.style.setProperty('overflow', 'auto', 'important');
        }
      }
    }
  };

  // --- 5. YouTube Ad-Skipper & Muter ---
  const isYouTube = /(^|\.)youtube\.com$/i.test(window.location.hostname);
  let ytWasMuted = false;
  let ytHandlingAd = false;
  let ytReportedThisAd = false;

  const tickYouTubeAdSkipper = () => {
    if (!isYouTube || !config.shield_enabled || !config.block_youtube_ads) return;
    const player = document.getElementById('movie_player');
    if (!player) return;

    const overlays = player.querySelectorAll('.ytp-ad-overlay-container, .ytp-ad-image-overlay, .ytp-ad-overlay-close-button');
    for (const ov of overlays) {
      if (ov.classList.contains('ytp-ad-overlay-close-button')) {
        ov.click();
      } else {
        ov.style.setProperty('display', 'none', 'important');
      }
    }

    const adActive =
      player.classList.contains('ad-showing') ||
      player.classList.contains('ad-interrupting');
    const video = player.querySelector('video');

    if (adActive) {
      if (!ytHandlingAd) {
        ytHandlingAd = true;
        ytReportedThisAd = false;
        ytWasMuted = video ? video.muted : false;
      }
      if (video) {
        video.muted = true;
        try {
          if (video.playbackRate < 16) video.playbackRate = 16;
          if (isFinite(video.duration) && video.duration > 0 && video.currentTime < video.duration - 0.5) {
            video.currentTime = video.duration;
          }
        } catch (_) {}
      }
      const skipBtn = document.querySelector(
        '.ytp-skip-ad-button, .ytp-ad-skip-button-modern, .ytp-ad-skip-button, .ytp-skip-ad-button__text'
      );
      if (skipBtn && typeof skipBtn.click === 'function') {
        skipBtn.click();
      }
      if (!ytReportedThisAd) {
        ytReportedThisAd = true;
        reportBlocked();
      }
    } else if (ytHandlingAd) {
      ytHandlingAd = false;
      ytReportedThisAd = false;
      if (video) {
        video.muted = ytWasMuted;
        try { video.playbackRate = 1; } catch (_) {}
      }
    }
  };

  let scanScheduled = false;
  const scheduleScan = () => {
    if (scanScheduled) return;
    scanScheduled = true;
    const run = () => {
      scanScheduled = false;
      cleanAdsAndCookies();
      tickYouTubeAdSkipper();
    };
    if (typeof window.requestAnimationFrame === 'function') {
      window.requestAnimationFrame(run);
    } else {
      window.setTimeout(run, 120);
    }
  };

  const attachObservers = () => {
    syncStyles();
    cleanAdsAndCookies();
    tickYouTubeAdSkipper();

    const target = document.documentElement || document.body;
    if (target && typeof MutationObserver === 'function') {
      const observer = new MutationObserver(() => scheduleScan());
      observer.observe(target, {
        childList: true,
        subtree: true,
        attributes: true,
        attributeFilter: ['class', 'style'],
      });
    }

    if (isYouTube) {
      window.setInterval(tickYouTubeAdSkipper, 350);
    }
  };

  window.__fogserApplyShieldConfig = (nextCfg) => {
    config = Object.assign({}, defaultCfg, nextCfg || {});
    syncStyles();
    scheduleScan();
  };

  if (document.readyState === 'loading') {
    document.addEventListener('DOMContentLoaded', attachObservers, { once: true });
    syncStyles();
  } else {
    attachObservers();
  }
})();
"#;
