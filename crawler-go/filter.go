package main

import (
	"net"
	"net/url"
	"path"
	"strings"
)

var blockedExtensions = map[string]bool{
	".png": true, ".jpg": true, ".jpeg": true, ".gif": true, ".webp": true, ".svg": true, ".ico": true,
	".mp4": true, ".webm": true, ".mp3": true, ".wav": true, ".ogg": true, ".avi": true, ".mov": true,
	".pdf": true, ".zip": true, ".tar": true, ".gz": true, ".7z": true, ".rar": true, ".exe": true,
	".dmg": true, ".apk": true, ".ipa": true, ".css": true, ".js": true, ".mjs": true, ".json": true,
	".xml": true, ".woff": true, ".woff2": true, ".ttf": true, ".eot": true,
}

var trackingParams = map[string]bool{
	"utm_source": true, "utm_medium": true, "utm_campaign": true, "utm_term": true, "utm_content": true,
	"fbclid": true, "gclid": true, "msclkid": true, "ref": true, "mc_cid": true, "mc_eid": true,
}

func normalizeDomain(rawHost string) string {
	host := strings.ToLower(strings.TrimSpace(rawHost))
	host = strings.TrimPrefix(host, "www.")
	if h, _, err := net.SplitHostPort(host); err == nil {
		host = h
	}
	return host
}

func isPrivateOrLocalHost(host string) bool {
	h := strings.ToLower(strings.TrimSpace(host))
	if h == "" || h == "localhost" || strings.HasSuffix(h, ".localhost") || strings.HasSuffix(h, ".local") {
		return true
	}
	ip := net.ParseIP(h)
	if ip == nil {
		return false
	}
	return ip.IsLoopback() || ip.IsPrivate() || ip.IsLinkLocalUnicast() || ip.IsLinkLocalMulticast() || ip.IsUnspecified()
}

func normalizeURL(raw string, base *url.URL) (string, string, bool) {
	trimmed := strings.TrimSpace(raw)
	if trimmed == "" || strings.HasPrefix(trimmed, "#") || strings.HasPrefix(trimmed, "javascript:") ||
		strings.HasPrefix(trimmed, "mailto:") || strings.HasPrefix(trimmed, "tel:") || strings.HasPrefix(trimmed, "data:") {
		return "", "", false
	}

	u, err := url.Parse(trimmed)
	if err != nil {
		return "", "", false
	}
	if base != nil {
		u = base.ResolveReference(u)
	}
	if u.Scheme != "http" && u.Scheme != "https" {
		return "", "", false
	}
	u.Fragment = ""

	domain := normalizeDomain(u.Hostname())
	if domain == "" || isPrivateOrLocalHost(u.Hostname()) || !strings.Contains(domain, ".") {
		return "", "", false
	}

	ext := strings.ToLower(path.Ext(u.Path))
	if blockedExtensions[ext] {
		return "", "", false
	}

	q := u.Query()
	changed := false
	for k := range q {
		if trackingParams[strings.ToLower(k)] {
			q.Del(k)
			changed = true
		}
	}
	if changed {
		u.RawQuery = q.Encode()
	}

	out := u.String()
	if len(out) > 512 {
		return "", "", false
	}
	return out, domain, true
}

func normalizeImageURL(raw string, base *url.URL) (string, bool) {
	trimmed := strings.TrimSpace(raw)
	if trimmed == "" || strings.HasPrefix(trimmed, "data:") {
		return "", false
	}
	u, err := url.Parse(trimmed)
	if err != nil {
		return "", false
	}
	if base != nil {
		u = base.ResolveReference(u)
	}
	if u.Scheme != "http" && u.Scheme != "https" {
		return "", false
	}
	if isPrivateOrLocalHost(u.Hostname()) {
		return "", false
	}
	u.Fragment = ""
	out := u.String()
	if len(out) > 512 {
		return "", false
	}
	return out, true
}
