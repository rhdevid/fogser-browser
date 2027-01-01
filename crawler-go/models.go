package main

import "time"

// Config holds crawler runtime configuration loaded strictly from environment variables.
type Config struct {
	TursoPagesURL       string
	TursoPagesToken     string
	TursoQueueURL       string
	TursoQueueToken     string
	GatewayWorkerURL    string
	GatewayIngestToken  string
	FallbackWorkerURL   string
	FallbackIngestToken string
	BatchSize           int
	Workers             int
	MaxDepth            int
	MaxRuntime          time.Duration
	RequestTimeout      time.Duration
	MaxLinksPerPage     int
	MaxImagesPerPage    int
	SeedURLs            []string
}

// QueueItem represents a pending URL claimed from the Turso crawl_queue table.
type QueueItem struct {
	ID       int64
	URL      string
	Domain   string
	Priority int
	Depth    int
	Attempts int
}

// PageRecord represents an indexed document stored in Turso Account 1 or D1 Account 2 fallback.
type PageRecord struct {
	URL           string `json:"url"`
	Domain        string `json:"domain"`
	Title         string `json:"title"`
	Description   string `json:"description"`
	Keywords      string `json:"keywords"`
	H1            string `json:"h1"`
	Content       string `json:"content"`
	Language      string `json:"language"`
	HTTPStatus    int    `json:"http_status"`
	Boosted       bool   `json:"boosted"`
	PriorityScore int    `json:"priority_score"`
}

// ImageRecord represents an image with valid alt text pushed to worker-gateway (/ingest-images).
type ImageRecord struct {
	ImageURL string `json:"image_url"`
	PageURL  string `json:"page_url"`
	Domain   string `json:"domain"`
	AltText  string `json:"alt_text"`
	Title    string `json:"title"`
	Width    int    `json:"width"`
	Height   int    `json:"height"`
}

// CrawlResult holds the outcome of fetching and parsing a single queued URL.
type CrawlResult struct {
	Item       QueueItem
	Page       *PageRecord
	Images     []ImageRecord
	Discovered []string
	Skipped    bool
	Err        error
}

// Turso HTTP v2 pipeline protocol types.
type tursoPipelineReq struct {
	Requests []tursoRequest `json:"requests"`
}

type tursoRequest struct {
	Type string     `json:"type"`
	Stmt *tursoStmt `json:"stmt,omitempty"`
}

type tursoStmt struct {
	SQL  string     `json:"sql"`
	Args []tursoArg `json:"args,omitempty"`
}

type tursoArg struct {
	Type  string `json:"type"`
	Value string `json:"value,omitempty"`
}

type tursoPipelineResp struct {
	Results []tursoResultItem `json:"results"`
}

type tursoResultItem struct {
	Type     string          `json:"type"`
	Error    *tursoError     `json:"error,omitempty"`
	Response *tursoExecBlock `json:"response,omitempty"`
}

type tursoError struct {
	Message string `json:"message"`
}

type tursoExecBlock struct {
	Result *tursoQueryResult `json:"result,omitempty"`
}

type tursoQueryResult struct {
	Cols []tursoCol    `json:"cols"`
	Rows [][]tursoCell `json:"rows"`
}

type tursoCol struct {
	Name string `json:"name"`
}

type tursoCell struct {
	Type  string      `json:"type"`
	Value interface{} `json:"value"`
}
