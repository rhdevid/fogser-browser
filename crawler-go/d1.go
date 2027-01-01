package main

import (
	"bytes"
	"context"
	"encoding/json"
	"fmt"
	"io"
	"net/http"
	"strings"
	"time"
)

// D1IngestClient replicates images to worker-gateway (/ingest-images, Account 1) and
// pages to worker-fallback (/ingest-pages, Account 2) using authenticated Bearer requests.
type D1IngestClient struct {
	gatewayURL    string
	gatewayToken  string
	fallbackURL   string
	fallbackToken string
	client        *http.Client
}

func NewD1IngestClient(gatewayURL, gatewayToken, fallbackURL, fallbackToken string, timeout time.Duration) *D1IngestClient {
	return &D1IngestClient{
		gatewayURL:    strings.TrimRight(strings.TrimSpace(gatewayURL), "/"),
		gatewayToken:  strings.TrimSpace(gatewayToken),
		fallbackURL:   strings.TrimRight(strings.TrimSpace(fallbackURL), "/"),
		fallbackToken: strings.TrimSpace(fallbackToken),
		client:        &http.Client{Timeout: timeout},
	}
}

func (c *D1IngestClient) postJSON(ctx context.Context, endpoint, token string, payload interface{}) error {
	body, err := json.Marshal(payload)
	if err != nil {
		return fmt.Errorf("marshal ingest payload: %w", err)
	}

	req, err := http.NewRequestWithContext(ctx, http.MethodPost, endpoint, bytes.NewReader(body))
	if err != nil {
		return fmt.Errorf("build ingest request: %w", err)
	}
	req.Header.Set("Content-Type", "application/json")
	req.Header.Set("Authorization", "Bearer "+token)

	resp, err := c.client.Do(req)
	if err != nil {
		return fmt.Errorf("ingest request failed: %w", err)
	}
	defer resp.Body.Close()

	respBody, _ := io.ReadAll(io.LimitReader(resp.Body, 4096))
	if resp.StatusCode < 200 || resp.StatusCode >= 300 {
		return fmt.Errorf("ingest HTTP %d: %s", resp.StatusCode, strings.TrimSpace(string(respBody)))
	}
	return nil
}

// PushImages sends image records with valid alt text to worker-gateway (/ingest-images).
func (c *D1IngestClient) PushImages(ctx context.Context, images []ImageRecord) (int, error) {
	if len(images) == 0 || c.gatewayURL == "" || c.gatewayToken == "" {
		return 0, nil
	}

	const batchSize = 150
	endpoint := c.gatewayURL + "/ingest-images"
	pushed := 0

	for i := 0; i < len(images); i += batchSize {
		end := i + batchSize
		if end > len(images) {
			end = len(images)
		}
		payload := struct {
			Images []ImageRecord `json:"images"`
		}{Images: images[i:end]}

		if err := c.postJSON(ctx, endpoint, c.gatewayToken, payload); err != nil {
			return pushed, err
		}
		pushed += end - i
	}
	return pushed, nil
}

// PushPagesFallback replicates page batches to worker-fallback (/ingest-pages).
func (c *D1IngestClient) PushPagesFallback(ctx context.Context, pages []PageRecord) (int, error) {
	if len(pages) == 0 || c.fallbackURL == "" || c.fallbackToken == "" {
		return 0, nil
	}

	const batchSize = 50
	endpoint := c.fallbackURL + "/ingest-pages"
	pushed := 0

	for i := 0; i < len(pages); i += batchSize {
		end := i + batchSize
		if end > len(pages) {
			end = len(pages)
		}
		payload := struct {
			Pages []PageRecord `json:"pages"`
		}{Pages: pages[i:end]}

		if err := c.postJSON(ctx, endpoint, c.fallbackToken, payload); err != nil {
			return pushed, err
		}
		pushed += end - i
	}
	return pushed, nil
}
