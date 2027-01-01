package main

import (
	"net"
	"net/url"
	"path"
	"strings"
)

const (
	maxURLLength = 120
	maxPathDepth = 4
)

// Non-HTML binary and media extensions excluded from crawling.
var blockedExtensions = map[string]struct{}{
	".zip": {}, ".exe": {}, ".mp4": {}, ".mp3": {},
	".iso": {}, ".dmg": {}, ".rar": {}, ".7z": {},
	".tar": {}, ".gz": {}, ".avi": {}, ".mov": {},
	".wav": {}, ".mkv": {}, ".pdf": {}, ".apk": {},
	".bin": {}, ".pkg": {}, ".deb": {}, ".rpm": {},
}

// Low-value utility and pagination path markers excluded from the search index.
var blockedPathSubstrings = []string{
	"/login",
	"/signin",
	"/signup",
	"/register",
	"/logout",
	"/cart",
	"/checkout",
	"/wp-admin",
	"/wp-login",
	"/tag/",
	"/page/",
	"/feed/",
}

// Exact tracking query parameter names stripped during normalization.
var trackingParams = map[string]struct{}{
	"fbclid":    {},
	"gclid":     {},
	"dclid":     {},
	"msclkid":   {},
	"ref":       {},
	"ref_src":   {},
	"ref_url":   {},
	"session":   {},
	"sessionid": {},
	"phpsessid": {},
	"jsessionid": {},
	"mc_cid":    {},
	"mc_eid":    {},
	"igshid":    {},
	"_ga":       {},
}

// isPrivateOrLocalHost blocks loopback, link-local, RFC1918 private, and local hosts (SSRF guard).
func isPrivateOrLocalHost(host string) bool {
	h := strings.TrimSpace(strings.ToLower(host))
	if h == "" || h == "localhost" || strings.HasSuffix(h, ".local") || strings.HasSuffix(h, ".internal") {
		return true
	}
	ip := net.ParseIP(h)
	if ip == nil {
		return false
	}
	return ip.IsLoopback() || ip.IsPrivate() || ip.IsLinkLocalUnicast() || ip.IsLinkLocalMulticast() || ip.IsUnspecified()
}

// stripTrackingParams removes utm_* and known analytics/session parameters from query string.
func stripTrackingParams(u *url.URL) {
	if u.RawQuery == "" {
		return
	}
	q := u.Query()
	for key := range q {
		lk := strings.ToLower(key)
		if strings.HasPrefix(lk, "utm_") {
			q.Del(key)
			continue
		}
		if _, blocked := trackingParams[lk]; blocked {
			q.Del(key)
		}
	}
	u.RawQuery = q.Encode()
}

// pathDepth counts non-empty path segments (e.g., /a/b/c/d -> 4, /a/b/c/d/e -> 5).
func pathDepth(p string) int {
	trimmed := strings.Trim(p, "/")
	if trimmed == "" {
		return 0
	}
	return len(strings.Split(trimmed, "/"))
}

// hasBlockedExtension checks whether the URL path ends with a non-web file extension.
func hasBlockedExtension(p string) bool {
	ext := strings.ToLower(path.Ext(p))
	if ext == "" {
		return false
	}
	_, blocked := blockedExtensions[ext]
	return blocked
}

// hasBlockedPath checks whether the lowercased path contains junk/utility markers.
func hasBlockedPath(p string) bool {
	lp := strings.ToLower(p)
	for _, marker := range blockedPathSubstrings {
		if strings.Contains(lp, marker) {
			return true
		}
	}
	return false
}

// normalizeAndFilterURL canonicalizes a URL, strips tracking params and fragments,
// enforces anti-spam quality constraints, and returns "" if the URL should be skipped.
func normalizeAndFilterURL(raw string) string {
	trimmed := strings.TrimSpace(raw)
	if trimmed == "" {
		return ""
	}
	u, err := url.Parse(trimmed)
	if err != nil {
		return ""
	}
	scheme := strings.ToLower(u.Scheme)
	if scheme != "http" && scheme != "https" {
		return ""
	}
	if u.Host == "" || isPrivateOrLocalHost(u.Hostname()) {
		return ""
	}

	u.Scheme = scheme
	u.Host = strings.ToLower(u.Host)
	u.Fragment = ""
	if u.Path == "" {
		u.Path = "/"
	}
	stripTrackingParams(u)

	clean := u.String()
	if len(clean) > maxURLLength {
		return ""
	}
	if hasBlockedExtension(u.Path) || hasBlockedPath(u.Path) {
		return ""
	}
	if pathDepth(u.Path) > maxPathDepth {
		return ""
	}

	return clean
}

// normalizeImageURL validates an image src URL (http/https only, fragment removed, no SSRF hosts).
// Unlike page URLs, image URLs are not constrained to maxURLLength=120 or path depth=4 because
// CDNs frequently serve resized assets with longer signed paths.
func normalizeImageURL(raw string) string {
	u, err := url.Parse(strings.TrimSpace(raw))
	if err != nil {
		return ""
	}
	scheme := strings.ToLower(u.Scheme)
	if scheme != "http" && scheme != "https" {
		return ""
	}
	if u.Host == "" || isPrivateOrLocalHost(u.Hostname()) {
		return ""
	}
	u.Scheme = scheme
	u.Fragment = ""
	return u.String()
}

// domainFromURL extracts a normalized lowercase hostname without a leading "www.".
func domainFromURL(raw string) string {
	u, err := url.Parse(raw)
	if err != nil {
		return ""
	}
	return strings.TrimPrefix(strings.ToLower(u.Hostname()), "www.")
}

// resolvePageURL resolves a relative href against base and applies anti-spam filtering.
func resolvePageURL(base *url.URL, ref string) string {
	trimmed := strings.TrimSpace(ref)
	if trimmed == "" ||
		strings.HasPrefix(trimmed, "data:") ||
		strings.HasPrefix(trimmed, "javascript:") ||
		strings.HasPrefix(trimmed, "mailto:") ||
		strings.HasPrefix(trimmed, "tel:") {
		return ""
	}
	parsed, err := url.Parse(trimmed)
	if err != nil {
		return ""
	}
	return normalizeAndFilterURL(base.ResolveReference(parsed).String())
}

// resolveImageURL resolves a relative img src against base and applies image safety checks.
func resolveImageURL(base *url.URL, ref string) string {
	trimmed := strings.TrimSpace(ref)
	if trimmed == "" || strings.HasPrefix(trimmed, "data:") {
		return ""
	}
	parsed, err := url.Parse(trimmed)
	if err != nil {
		return ""
	}
	return normalizeImageURL(base.ResolveReference(parsed).String())
}

// isNoIndexDirective returns true when a robots meta content string requests noindex.
func isNoIndexDirective(content string) bool {
	parts := strings.Split(strings.ToLower(content), ",")
	for _, p := range parts {
		token := strings.TrimSpace(p)
		if token == "noindex" || token == "none" {
			return true
		}
	}
	return false
}
