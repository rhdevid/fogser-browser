package main

import (
	"bytes"
	"encoding/json"
	"fmt"
	"net/http"
	"strings"
	"time"
)

func postJSONWithBearer(targetURL string, token string, payload any) error {
	base := strings.TrimRight(strings.TrimSpace(targetURL), "/")
	if base == "" || strings.TrimSpace(token) == "" {
		return nil
	}
	data, err := json.Marshal(payload)
	if err != nil {
		return err
	}
	req, err := http.NewRequest(http.MethodPost, base+"/ingest", bytes.NewReader(data))
	if err != nil {
		return err
	}
	req.Header.Set("Authorization", "Bearer "+strings.TrimSpace(token))
	req.Header.Set("Content-Type", "application/json")

	client := &http.Client{Timeout: 20 * time.Second}
	resp, err := client.Do(req)
	if err != nil {
		return err
	}
	defer resp.Body.Close()
	if resp.StatusCode < 200 || resp.StatusCode >= 300 {
		return fmt.Errorf("ingest %s returned HTTP %d", base, resp.StatusCode)
	}
	return nil
}

func pushImagesToGateway(cfg Config, images []CrawledImage) error {
	if len(images) == 0 || cfg.GatewayWorkerURL == "" || cfg.GatewayIngestToken == "" {
		return nil
	}
	const chunk = 100
	for i := 0; i < len(images); i += chunk {
		end := i + chunk
		if end > len(images) {
			end = len(images)
		}
		if err := postJSONWithBearer(cfg.GatewayWorkerURL, cfg.GatewayIngestToken, map[string]any{
			"images": images[i:end],
		}); err != nil {
			return err
		}
	}
	return nil
}

func pushPagesToFallback(cfg Config, pages []CrawledPage) error {
	if len(pages) == 0 || cfg.FallbackWorkerURL == "" || cfg.FallbackIngestToken == "" {
		return nil
	}
	const chunk = 100
	for i := 0; i < len(pages); i += chunk {
		end := i + chunk
		if end > len(pages) {
			end = len(pages)
		}
		if err := postJSONWithBearer(cfg.FallbackWorkerURL, cfg.FallbackIngestToken, map[string]any{
			"pages": pages[i:end],
		}); err != nil {
			return err
		}
	}
	return nil
}
