package main

import (
	"context"
	"fmt"
	"io"
	"net/http"
	"net/url"
	"strconv"
	"strings"
	"sync"
	"time"

	"golang.org/x/net/html"
)

const (
	userAgent       = "FogserBot/1.0 (+https://fogser.io/bot)"
	maxBodyBytes    = 2 << 20 // 2 MB cap per page
	maxContentChars = 16000
	perDomainDelay  = 500 * time.Millisecond // Max 2 requests/second per domain
)

type domainLimiter struct {
	mu   sync.Mutex
	last map[string]time.Time
}

func newDomainLimiter() *domainLimiter {
	return &domainLimiter{last: make(map[string]time.Time)}
}

func (l *domainLimiter) wait(ctx context.Context, domain string) error {
	l.mu.Lock()
	prev := l.last[domain]
	now := time.Now()
	waitDur := perDomainDelay - now.Sub(prev)
	if waitDur < 0 {
		waitDur = 0
	}
	l.last[domain] = now.Add(waitDur)
	l.mu.Unlock()

	if waitDur == 0 {
		return nil
	}
	timer := time.NewTimer(waitDur)
	defer timer.Stop()
	select {
	case <-ctx.Done():
		return ctx.Err()
	case <-timer.C:
		return nil
	}
}

func newHTTPClient(timeout time.Duration) *http.Client {
	return &http.Client{
		Timeout: timeout,
		CheckRedirect: func(req *http.Request, via []*http.Request) error {
			if len(via) >= 5 {
				return fmt.Errorf("too many redirects")
			}
			scheme := strings.ToLower(req.URL.Scheme)
			if scheme != "http" && scheme != "https" {
				return fmt.Errorf("unsupported redirect scheme")
			}
			if isPrivateOrLocalHost(req.URL.Hostname()) {
				return fmt.Errorf("blocked redirect host")
			}
			return nil
		},
	}
}

// runCrawlWorkers processes queued URLs across up to cfg.Workers concurrent goroutines.
func runCrawlWorkers(ctx context.Context, cfg Config, items []QueueItem) []CrawlResult {
	if len(items) == 0 {
		return nil
	}

	workerCount := cfg.Workers
	if workerCount < 1 {
		workerCount = 1
	}
	if workerCount > len(items) {
		workerCount = len(items)
	}

	client := newHTTPClient(cfg.RequestTimeout)
	limiter := newDomainLimiter()

	jobs := make(chan QueueItem, len(items))
	results := make(chan CrawlResult, len(items))

	var wg sync.WaitGroup
	for i := 0; i < workerCount; i++ {
		wg.Add(1)
		go func() {
			defer wg.Done()
			for item := range jobs {
				if ctx.Err() != nil {
					results <- CrawlResult{Item: item, Err: ctx.Err()}
					continue
				}
				results <- fetchAndParse(ctx, client, limiter, cfg, item)
			}
		}()
	}

	for _, item := range items {
		jobs <- item
	}
	close(jobs)

	wg.Wait()
	close(results)

	out := make([]CrawlResult, 0, len(items))
	for res := range results {
		out = append(out, res)
	}
	return out
}

func fetchAndParse(ctx context.Context, client *http.Client, limiter *domainLimiter, cfg Config, item QueueItem) CrawlResult {
	res := CrawlResult{Item: item}

	cleanURL := normalizeAndFilterURL(item.URL)
	if cleanURL == "" {
		res.Skipped = true
		return res
	}
	dom := domainFromURL(cleanURL)

	if err := limiter.wait(ctx, dom); err != nil {
		res.Err = err
		return res
	}

	req, err := http.NewRequestWithContext(ctx, http.MethodGet, cleanURL, nil)
	if err != nil {
		res.Err = err
		return res
	}
	req.Header.Set("User-Agent", userAgent)
	req.Header.Set("Accept", "text/html,application/xhtml+xml;q=0.9,*/*;q=0.5")

	resp, err := client.Do(req)
	if err != nil {
		res.Err = err
		return res
	}
	defer resp.Body.Close()

	if resp.StatusCode >= 400 {
		res.Err = fmt.Errorf("HTTP %d", resp.StatusCode)
		return res
	}

	ctype := strings.ToLower(resp.Header.Get("Content-Type"))
	if ctype != "" && !strings.Contains(ctype, "text/html") && !strings.Contains(ctype, "application/xhtml") {
		res.Skipped = true
		return res
	}

	finalURL := normalizeAndFilterURL(resp.Request.URL.String())
	if finalURL == "" {
		res.Skipped = true
		return res
	}
	baseParsed, _ := url.Parse(finalURL)
	dom = domainFromURL(finalURL)

	rawBody, err := io.ReadAll(io.LimitReader(resp.Body, maxBodyBytes))
	if err != nil {
		res.Err = err
		return res
	}

	parsed := parseHTMLDocument(baseParsed, dom, finalURL, rawBody, cfg.MaxLinksPerPage, cfg.MaxImagesPerPage)
	if parsed.noIndex {
		res.Skipped = true
		return res
	}

	title := parsed.title
	if title == "" {
		title = dom
	}
	lang := parsed.lang
	if lang == "" {
		lang = "en"
	}

	// Score authority based on raw <meta name="description"> presence before fallback snippet synthesis.
	priorityScore, boosted := calculatePriorityScore(finalURL, dom, parsed.description, true)

	desc := parsed.description
	if desc == "" && len(parsed.content) > 0 {
		if len(parsed.content) > 220 {
			desc = parsed.content[:220] + "..."
		} else {
			desc = parsed.content
		}
	}

	res.Page = &PageRecord{
		URL:           finalURL,
		Domain:        dom,
		Title:         title,
		Description:   desc,
		Keywords:      parsed.keywords,
		H1:            parsed.h1,
		Content:       parsed.content,
		Language:      lang,
		HTTPStatus:    resp.StatusCode,
		Boosted:       boosted,
		PriorityScore: priorityScore,
	}
	res.Images = parsed.images
	if item.Depth < cfg.MaxDepth {
		res.Discovered = parsed.links
	}
	return res
}

type parsedHTML struct {
	title       string
	description string
	keywords    string
	h1          string
	content     string
	lang        string
	noIndex     bool
	links       []string
	images      []ImageRecord
}

func parseHTMLDocument(
	base *url.URL,
	domain string,
	pageURL string,
	raw []byte,
	maxLinks int,
	maxImages int,
) parsedHTML {
	z := html.NewTokenizer(strings.NewReader(string(raw)))

	var out parsedHTML
	var inTitle bool
	var inH1 bool
	var skipDepth int
	var textBuilder strings.Builder
	seenLinks := make(map[string]struct{})
	seenImages := make(map[string]struct{})

	for {
		tt := z.Next()
		switch tt {
		case html.ErrorToken:
			content := compactWhitespace(textBuilder.String())
			if len(content) > maxContentChars {
				content = content[:maxContentChars]
			}
			out.title = truncate(compactWhitespace(out.title), 300)
			out.description = truncate(compactWhitespace(out.description), 600)
			out.keywords = truncate(compactWhitespace(out.keywords), 400)
			out.h1 = truncate(compactWhitespace(out.h1), 300)
			out.content = content
			return out

		case html.StartTagToken, html.SelfClosingTagToken:
			tok := z.Token()
			tag := strings.ToLower(tok.Data)

			if tag == "html" {
				if v := attrVal(tok, "lang"); v != "" && len(v) <= 16 {
					out.lang = v
				}
			}
			if tag == "script" || tag == "style" || tag == "noscript" || tag == "svg" {
				if tt == html.StartTagToken {
					skipDepth++
				}
				continue
			}
			if tag == "title" && tt == html.StartTagToken {
				inTitle = true
				continue
			}
			if tag == "h1" && tt == html.StartTagToken && out.h1 == "" {
				inH1 = true
				continue
			}
			if tag == "meta" {
				name := strings.ToLower(attrVal(tok, "name"))
				prop := strings.ToLower(attrVal(tok, "property"))
				val := attrVal(tok, "content")

				if (name == "robots" || name == "googlebot") && isNoIndexDirective(val) {
					out.noIndex = true
					return out
				}
				if (name == "description" || prop == "og:description") && out.description == "" {
					out.description = val
				}
				if name == "keywords" && out.keywords == "" {
					out.keywords = val
				}
				continue
			}
			if tag == "a" && base != nil && len(out.links) < maxLinks {
				href := resolvePageURL(base, attrVal(tok, "href"))
				if href != "" && href != pageURL {
					if _, exists := seenLinks[href]; !exists {
						seenLinks[href] = struct{}{}
						out.links = append(out.links, href)
					}
				}
				continue
			}
			if tag == "img" && base != nil && len(out.images) < maxImages {
				alt := compactWhitespace(attrVal(tok, "alt"))
				// Only index images that carry a meaningful alt description.
				if len(alt) < 3 {
					continue
				}
				imgURL := resolveImageURL(base, attrVal(tok, "src"))
				if imgURL == "" {
					continue
				}
				w, _ := strconv.Atoi(attrVal(tok, "width"))
				h, _ := strconv.Atoi(attrVal(tok, "height"))
				if (w > 0 && w < 32) || (h > 0 && h < 32) {
					continue
				}
				if _, exists := seenImages[imgURL]; !exists {
					seenImages[imgURL] = struct{}{}
					out.images = append(out.images, ImageRecord{
						ImageURL: imgURL,
						PageURL:  pageURL,
						Domain:   domain,
						AltText:  truncate(alt, 400),
						Title:    truncate(compactWhitespace(attrVal(tok, "title")), 250),
						Width:    w,
						Height:   h,
					})
				}
			}

		case html.EndTagToken:
			tok := z.Token()
			tag := strings.ToLower(tok.Data)
			if tag == "title" {
				inTitle = false
			}
			if tag == "h1" {
				inH1 = false
			}
			if (tag == "script" || tag == "style" || tag == "noscript" || tag == "svg") && skipDepth > 0 {
				skipDepth--
			}

		case html.TextToken:
			if skipDepth > 0 {
				continue
			}
			txt := string(z.Text())
			if inTitle && len(out.title) < 300 {
				out.title += " " + txt
			} else if inH1 && len(out.h1) < 300 {
				out.h1 += " " + txt
			} else if textBuilder.Len() < maxContentChars {
				textBuilder.WriteString(" ")
				textBuilder.WriteString(txt)
			}
		}
	}
}

func attrVal(tok html.Token, key string) string {
	for _, a := range tok.Attr {
		if strings.EqualFold(a.Key, key) {
			return strings.TrimSpace(a.Val)
		}
	}
	return ""
}

func compactWhitespace(s string) string {
	return strings.Join(strings.Fields(s), " ")
}

func truncate(s string, max int) string {
	if len(s) <= max {
		return s
	}
	return s[:max]
}
