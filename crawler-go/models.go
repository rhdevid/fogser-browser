package main

import "time"

type Config struct {
	TursoPagesURL       string
	TursoPagesToken     string
	TursoQueueURL       string
	TursoQueueToken     string
	GatewayWorkerURL    string
	GatewayIngestToken  string
	FallbackWorkerURL   string
	FallbackIngestToken string
	SeedURLs            []string
	BatchSize           int
	Workers             int
	MaxDepth            int
	MaxRuntime          time.Duration
	RequestTimeout      time.Duration
	UserAgent           string
}

type QueueItem struct {
	ID       int64
	URL      string
	Domain   string
	Depth    int
	Priority int
	Attempts int
}

type CrawledPage struct {
	URL         string  `json:"url"`
	Domain      string  `json:"domain"`
	Title       string  `json:"title"`
	Description string  `json:"description"`
	Boosted     bool    `json:"boosted"`
	Authority   float64 `json:"authority"`
}

type CrawledImage struct {
	ImageURL string `json:"image_url"`
	PageURL  string `json:"page_url"`
	Domain   string `json:"domain"`
	AltText  string `json:"alt_text"`
	Title    string `json:"title"`
}

type CrawlOutcome struct {
	Item       QueueItem
	Page       *CrawledPage
	Images     []CrawledImage
	OutLinks   []string
	ErrMessage string
}
