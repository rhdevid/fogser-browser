package main

import (
	"context"
	"fmt"
	"html"
	"io"
	"net/http"
	"net/url"
	"regexp"
	"strings"
)

var (
	reTitle    = regexp.MustCompile(`(?is)<title[^>]*>(.*?)</title>`)
	reMetaDesc = regexp.MustCompile(`(?is)<meta\s+[^>]*?(?:name|property)\s*=\s*["'](?:description|og:description)["'][^>]*?content\s*=\s*["']([^"']*)["'][^>]*>`)
	reMetaAlt  = regexp.MustCompile(`(?is)<meta\s+[^>]*?content\s*=\s*["']([^"']*)["'][^>]*?(?:name|property)\s*=\s*["'](?:description|og:description)["'][^>]*>`)
	reAnchor   = regexp.MustCompile(`(?is)<a\s+[^>]*?href\s*=\s*["']([^"']+)["']`)
	reImgTag   = regexp.MustCompile(`(?is)<img\s+[^>]*>`)
	reImgSrc   = regexp.MustCompile(`(?is)\bsrc\s*=\s*["']([^"']+)["']`)
	reImgAlt   = regexp.MustCompile(`(?is)\balt\s*=\s*["']([^"']*)["']`)
	reSpaces   = regexp.MustCompile(`\s+`)
	reTags     = regexp.MustCompile(`(?s)<[^>]+>`)
)

func cleanText(raw string, maxLen int) string {
	stripped := reTags.ReplaceAllString(raw, " ")
	unescaped := html.UnescapeString(stripped)
	collapsed := strings.TrimSpace(reSpaces.ReplaceAllString(unescaped, " "))
	if len(collapsed) > maxLen {
		return collapsed[:maxLen]
	}
	return collapsed
}

func crawlOne(ctx context.Context, client *http.Client, cfg Config, item QueueItem) CrawlOutcome {
	out := CrawlOutcome{Item: item}

	normURL, domain, ok := normalizeURL(item.URL, nil)
	if !ok {
		out.ErrMessage = "blocked or invalid URL"
		return out
	}
	parsedBase, err := url.Parse(normURL)
	if err != nil {
		out.ErrMessage = err.Error()
		return out
	}

	req, err := http.NewRequestWithContext(ctx, http.MethodGet, normURL, nil)
	if err != nil {
		out.ErrMessage = err.Error()
		return out
	}
	req.Header.Set("User-Agent", cfg.UserAgent)
	req.Header.Set("Accept", "text/html,application/xhtml+xml;q=0.9,*/*;q=0.1")

	resp, err := client.Do(req)
	if err != nil {
		out.ErrMessage = err.Error()
		return out
	}
	defer resp.Body.Close()

	if resp.StatusCode < 200 || resp.StatusCode >= 400 {
		out.ErrMessage = fmt.Sprintf("HTTP %d", resp.StatusCode)
		return out
	}

	ct := strings.ToLower(resp.Header.Get("Content-Type"))
	if ct != "" && !strings.Contains(ct, "text/html") && !strings.Contains(ct, "application/xhtml") {
		out.ErrMessage = "non-HTML content"
		return out
	}

	bodyBytes, err := io.ReadAll(io.LimitReader(resp.Body, 1500*1024))
	if err != nil {
		out.ErrMessage = err.Error()
		return out
	}
	body := string(bodyBytes)

	title := ""
	if m := reTitle.FindStringSubmatch(body); len(m) > 1 {
		title = cleanText(m[1], 240)
	}
	if title == "" {
		title = domain
	}

	description := ""
	if m := reMetaDesc.FindStringSubmatch(body); len(m) > 1 {
		description = cleanText(m[1], 480)
	} else if m := reMetaAlt.FindStringSubmatch(body); len(m) > 1 {
		description = cleanText(m[1], 480)
	}

	boosted, authority := scorePage(domain, title, description, item.Depth)
	out.Page = &CrawledPage{
		URL:         normURL,
		Domain:      domain,
		Title:       title,
		Description: description,
		Boosted:     boosted,
		Authority:   authority,
	}

	// Collect outbound links up to max depth
	if item.Depth < cfg.MaxDepth {
		seen := make(map[string]bool)
		matches := reAnchor.FindAllStringSubmatch(body, 60)
		for _, m := range matches {
			if len(m) < 2 {
				continue
			}
			linkURL, _, ok := normalizeURL(m[1], parsedBase)
			if !ok || seen[linkURL] {
				continue
			}
			seen[linkURL] = true
			out.OutLinks = append(out.OutLinks, linkURL)
			if len(out.OutLinks) >= 25 {
				break
			}
		}
	}

	// Collect up to 12 images per page for Cloudflare D1 images index
	seenImg := make(map[string]bool)
	for _, tag := range reImgTag.FindAllString(body, 40) {
		sm := reImgSrc.FindStringSubmatch(tag)
		if len(sm) < 2 {
			continue
		}
		imgURL, ok := normalizeImageURL(sm[1], parsedBase)
		if !ok || seenImg[imgURL] {
			continue
		}
		seenImg[imgURL] = true
		alt := ""
		if am := reImgAlt.FindStringSubmatch(tag); len(am) > 1 {
			alt = cleanText(am[1], 240)
		}
		out.Images = append(out.Images, CrawledImage{
			ImageURL: imgURL,
			PageURL:  normURL,
			Domain:   domain,
			AltText:  alt,
			Title:    title,
		})
		if len(out.Images) >= 12 {
			break
		}
	}

	return out
}
