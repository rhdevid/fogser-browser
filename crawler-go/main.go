package main

import (
	"context"
	"fmt"
	"log"
	"net/http"
	"os"
	"strconv"
	"strings"
	"sync"
	"time"
)

func envInt(key string, fallback int) int {
	raw := strings.TrimSpace(os.Getenv(key))
	if raw == "" {
		return fallback
	}
	n, err := strconv.Atoi(raw)
	if err != nil || n <= 0 {
		return fallback
	}
	return n
}

func firstEnv(keys ...string) string {
	for _, k := range keys {
		if v := strings.TrimSpace(os.Getenv(k)); v != "" {
			return v
		}
	}
	return ""
}

func parseSeeds(raw string) []string {
	var out []string
	for _, part := range strings.Split(raw, ",") {
		if s := strings.TrimSpace(part); s != "" {
			out = append(out, s)
		}
	}
	return out
}

func loadConfig() Config {
	pagesURL := firstEnv("TURSO_PAGES_URL", "TURSO_DATABASE_URL")
	pagesToken := firstEnv("TURSO_PAGES_TOKEN", "TURSO_AUTH_TOKEN")
	queueURL := firstEnv("TURSO_QUEUE_URL", "TURSO_PAGES_URL", "TURSO_DATABASE_URL")
	queueToken := firstEnv("TURSO_QUEUE_TOKEN", "TURSO_PAGES_TOKEN", "TURSO_AUTH_TOKEN")

	return Config{
		TursoPagesURL:       pagesURL,
		TursoPagesToken:     pagesToken,
		TursoQueueURL:       queueURL,
		TursoQueueToken:     queueToken,
		GatewayWorkerURL:    strings.TrimSpace(os.Getenv("GATEWAY_WORKER_URL")),
		GatewayIngestToken:  strings.TrimSpace(os.Getenv("GATEWAY_INGEST_TOKEN")),
		FallbackWorkerURL:   strings.TrimSpace(os.Getenv("WORKER_FALLBACK_URL")),
		FallbackIngestToken: strings.TrimSpace(os.Getenv("FALLBACK_INGEST_TOKEN")),
		SeedURLs:            parseSeeds(os.Getenv("SEED_URLS")),
		BatchSize:           envInt("CRAWL_BATCH_SIZE", 100),
		Workers:             envInt("CRAWL_WORKERS", 50),
		MaxDepth:            envInt("CRAWL_MAX_DEPTH", 3),
		MaxRuntime:          time.Duration(envInt("CRAWL_MAX_RUNTIME_MIN", 20)) * time.Minute,
		RequestTimeout:      time.Duration(envInt("CRAWL_TIMEOUT_SEC", 15)) * time.Second,
		UserAgent:           "FogserBot/1.0 (+https://fogser.aurvezly.biz.id)",
	}
}

func main() {
	cfg := loadConfig()
	if cfg.TursoPagesURL == "" || cfg.TursoPagesToken == "" {
		log.Fatal("Missing TURSO_PAGES_URL / TURSO_PAGES_TOKEN (or TURSO_DATABASE_URL / TURSO_AUTH_TOKEN)")
	}

	pagesDB := newTursoClient(cfg.TursoPagesURL, cfg.TursoPagesToken)
	queueDB := newTursoClient(cfg.TursoQueueURL, cfg.TursoQueueToken)

	if err := queueDB.ResetStaleProcessing(); err != nil {
		log.Printf("warning: failed to reset stale queue rows: %v", err)
	}

	if len(cfg.SeedURLs) > 0 {
		if err := queueDB.EnqueueURLs(cfg.SeedURLs, 0, 80); err != nil {
			log.Printf("warning: failed to seed URLs: %v", err)
		} else {
			log.Printf("Seeded %d URL(s) into crawl_queue", len(cfg.SeedURLs))
		}
	}

	items, err := queueDB.ClaimBatch(cfg.BatchSize)
	if err != nil {
		log.Fatalf("failed to claim queue batch: %v", err)
	}
	if len(items) == 0 {
		log.Println("Queue is empty — no pending URLs to crawl.")
		return
	}

	log.Printf("Claimed %d URL(s); starting %d concurrent workers (max depth %d)", len(items), cfg.Workers, cfg.MaxDepth)

	ctx, cancel := context.WithTimeout(context.Background(), cfg.MaxRuntime)
	defer cancel()

	client := &http.Client{
		Timeout: cfg.RequestTimeout,
		CheckRedirect: func(req *http.Request, via []*http.Request) error {
			if len(via) >= 5 {
				return fmt.Errorf("too many redirects")
			}
			if isPrivateOrLocalHost(req.URL.Hostname()) {
				return fmt.Errorf("redirect to private host blocked")
			}
			return nil
		},
	}

	jobs := make(chan QueueItem, len(items))
	results := make(chan CrawlOutcome, len(items))
	for _, it := range items {
		jobs <- it
	}
	close(jobs)

	workerCount := cfg.Workers
	if workerCount > len(items) {
		workerCount = len(items)
	}

	var wg sync.WaitGroup
	for i := 0; i < workerCount; i++ {
		wg.Add(1)
		go func() {
			defer wg.Done()
			for item := range jobs {
				if ctx.Err() != nil {
					results <- CrawlOutcome{Item: item, ErrMessage: "batch runtime reached"}
					continue
				}
				results <- crawlOne(ctx, client, cfg, item)
			}
		}()
	}
	wg.Wait()
	close(results)

	var (
		outcomes  []CrawlOutcome
		pages     []CrawledPage
		images    []CrawledImage
		newLinks  []string
		seenLinks = make(map[string]bool)
		failCount int
	)

	for out := range results {
		outcomes = append(outcomes, out)
		if out.ErrMessage != "" {
			failCount++
			continue
		}
		if out.Page != nil {
			pages = append(pages, *out.Page)
		}
		images = append(images, out.Images...)
		for _, link := range out.OutLinks {
			if !seenLinks[link] {
				seenLinks[link] = true
				newLinks = append(newLinks, link)
			}
		}
	}

	if err := pagesDB.UpsertPages(pages); err != nil {
		log.Fatalf("failed to upsert pages into Turso: %v", err)
	}
	if err := queueDB.MarkQueueResults(outcomes); err != nil {
		log.Printf("warning: failed to update queue statuses: %v", err)
	}
	if len(newLinks) > 0 {
		if len(newLinks) > 1000 {
			newLinks = newLinks[:1000]
		}
		if err := queueDB.EnqueueURLs(newLinks, 1, 10); err != nil {
			log.Printf("warning: failed to enqueue discovered links: %v", err)
		}
	}

	if err := pushImagesToGateway(cfg, images); err != nil {
		log.Printf("warning: failed to push images to worker-gateway: %v", err)
	}
	if err := pushPagesToFallback(cfg, pages); err != nil {
		log.Printf("warning: failed to push pages to worker-fallback: %v", err)
	}

	log.Printf("Crawl complete: %d pages indexed, %d failed, %d images extracted, %d links queued",
		len(pages), failCount, len(images), len(newLinks))
}
