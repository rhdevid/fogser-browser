package main

import (
	"context"
	"fmt"
	"log"
	"os"
	"os/signal"
	"strconv"
	"strings"
	"syscall"
	"time"
)

const maxTursoConsecutiveFailures = 2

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

func firstNonEmpty(keys ...string) string {
	for _, k := range keys {
		if v := strings.TrimSpace(os.Getenv(k)); v != "" {
			return v
		}
	}
	return ""
}

func loadConfig() Config {
	var seeds []string
	for _, s := range strings.Split(os.Getenv("SEED_URLS"), ",") {
		if trimmed := strings.TrimSpace(s); trimmed != "" {
			seeds = append(seeds, trimmed)
		}
	}

	return Config{
		TursoPagesURL:       firstNonEmpty("TURSO_PAGES_URL", "TURSO_DATABASE_URL"),
		TursoPagesToken:     firstNonEmpty("TURSO_PAGES_TOKEN", "TURSO_AUTH_TOKEN"),
		TursoQueueURL:       firstNonEmpty("TURSO_QUEUE_URL", "TURSO_DATABASE_URL", "TURSO_PAGES_URL"),
		TursoQueueToken:     firstNonEmpty("TURSO_QUEUE_TOKEN", "TURSO_AUTH_TOKEN", "TURSO_PAGES_TOKEN"),
		GatewayWorkerURL:    firstNonEmpty("GATEWAY_WORKER_URL"),
		GatewayIngestToken:  firstNonEmpty("GATEWAY_INGEST_TOKEN"),
		FallbackWorkerURL:   firstNonEmpty("WORKER_FALLBACK_URL", "FALLBACK_WORKER_URL"),
		FallbackIngestToken: firstNonEmpty("FALLBACK_INGEST_TOKEN"),
		BatchSize:           envInt("CRAWL_BATCH_SIZE", 100),
		Workers:             envInt("CRAWL_WORKERS", 50),
		MaxDepth:            envInt("CRAWL_MAX_DEPTH", 3),
		MaxRuntime:          time.Duration(envInt("CRAWL_MAX_RUNTIME_MIN", 20)) * time.Minute,
		RequestTimeout:      time.Duration(envInt("CRAWL_TIMEOUT_SEC", 15)) * time.Second,
		MaxLinksPerPage:     envInt("CRAWL_MAX_LINKS_PER_PAGE", 25),
		MaxImagesPerPage:    envInt("CRAWL_MAX_IMAGES_PER_PAGE", 15),
		SeedURLs:            seeds,
	}
}

func main() {
	cfg := loadConfig()
	if cfg.TursoQueueURL == "" || cfg.TursoQueueToken == "" {
		log.Fatal("TURSO_QUEUE_URL (or TURSO_DATABASE_URL) and its auth token must be set")
	}
	if cfg.TursoPagesURL == "" || cfg.TursoPagesToken == "" {
		log.Fatal("TURSO_PAGES_URL (or TURSO_DATABASE_URL) and its auth token must be set")
	}

	rootCtx, stop := signal.NotifyContext(context.Background(), os.Interrupt, syscall.SIGTERM)
	defer stop()

	ctx, cancel := context.WithTimeout(rootCtx, cfg.MaxRuntime)
	defer cancel()

	started := time.Now()
	tursoQueue := NewTursoClient(cfg.TursoQueueURL, cfg.TursoQueueToken, cfg.RequestTimeout)
	tursoPages := NewTursoClient(cfg.TursoPagesURL, cfg.TursoPagesToken, cfg.RequestTimeout)
	d1 := NewD1IngestClient(
		cfg.GatewayWorkerURL,
		cfg.GatewayIngestToken,
		cfg.FallbackWorkerURL,
		cfg.FallbackIngestToken,
		cfg.RequestTimeout,
	)

	if err := tursoQueue.SeedIfEmpty(ctx, cfg.SeedURLs); err != nil {
		log.Printf("seed warning: %v", err)
	}

	items, err := tursoQueue.ClaimBatch(ctx, cfg.BatchSize)
	if err != nil {
		log.Fatalf("claim batch failed: %v", err)
	}
	if len(items) == 0 {
		fmt.Println("No pending URLs in crawl_queue.")
		return
	}

	fmt.Printf(
		"Crawling %d URLs with %d concurrent workers (deadline=%s)...\n",
		len(items),
		cfg.Workers,
		cfg.MaxRuntime,
	)
	results := runCrawlWorkers(ctx, cfg, items)

	pages := make([]PageRecord, 0, len(results))
	images := make([]ImageRecord, 0)
	nextQueue := make([]QueueItem, 0)
	skipped := 0
	failed := 0

	for _, r := range results {
		if r.Skipped {
			skipped++
			continue
		}
		if r.Err != nil || r.Page == nil {
			failed++
			continue
		}
		pages = append(pages, *r.Page)
		images = append(images, r.Images...)
		for _, link := range r.Discovered {
			dom := domainFromURL(link)
			score, _ := calculatePriorityScore(link, dom, "", false)
			nextQueue = append(nextQueue, QueueItem{
				URL:      link,
				Domain:   dom,
				Priority: score,
				Depth:    r.Item.Depth + 1,
			})
		}
	}

	// Circuit breaker: write pages in chunks to Turso Account 1.
	// After 2 consecutive failures, permanently switch remaining writes for this session
	// to Cloudflare D1 Account 2 via worker-fallback (/ingest-pages).
	const chunkSize = 25
	tursoSaved := 0
	fallbackSaved := 0
	consecutiveFailures := 0
	circuitOpen := false

	for i := 0; i < len(pages); i += chunkSize {
		end := i + chunkSize
		if end > len(pages) {
			end = len(pages)
		}
		chunk := pages[i:end]

		if !circuitOpen {
			if err := tursoPages.SavePagesChunk(ctx, chunk); err != nil {
				consecutiveFailures++
				log.Printf("turso save chunk failed (%d/%d): %v", consecutiveFailures, maxTursoConsecutiveFailures, err)

				// Replicate the failed chunk immediately to fallback D1 Account 2.
				n, fbErr := d1.PushPagesFallback(ctx, chunk)
				if fbErr != nil {
					log.Printf("fallback ingest error: %v", fbErr)
				} else {
					fallbackSaved += n
				}

				if consecutiveFailures >= maxTursoConsecutiveFailures {
					circuitOpen = true
					log.Println("circuit breaker tripped: switching all remaining page writes to D1 Account 2 fallback")
				}
				continue
			}

			consecutiveFailures = 0
			tursoSaved += len(chunk)

			// Keep fallback index warm with a best-effort replica when configured.
			n, fbErr := d1.PushPagesFallback(ctx, chunk)
			if fbErr != nil {
				log.Printf("fallback replication warning: %v", fbErr)
			} else {
				fallbackSaved += n
			}
		} else {
			n, fbErr := d1.PushPagesFallback(ctx, chunk)
			if fbErr != nil {
				log.Printf("fallback ingest error: %v", fbErr)
			} else {
				fallbackSaved += n
			}
		}
	}

	if err := tursoQueue.EnqueueURLs(ctx, nextQueue); err != nil {
		log.Printf("enqueue error: %v", err)
	}
	if err := tursoQueue.MarkResults(ctx, results); err != nil {
		log.Printf("mark results error: %v", err)
	}

	imagesPushed, err := d1.PushImages(ctx, images)
	if err != nil {
		log.Printf("gateway images ingest error: %v", err)
	}

	fmt.Printf(
		"Done in %s — pages=%d, turso_saved=%d, fallback_saved=%d, circuit_open=%t, skipped=%d, failed=%d, discovered=%d, images_pushed=%d\n",
		time.Since(started).Round(time.Millisecond),
		len(pages),
		tursoSaved,
		fallbackSaved,
		circuitOpen,
		skipped,
		failed,
		len(nextQueue),
		imagesPushed,
	)
}
