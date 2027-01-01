package main

import (
	"bytes"
	"context"
	"encoding/json"
	"fmt"
	"io"
	"net/http"
	"strconv"
	"strings"
	"time"
)

// TursoClient executes parameterized SQL against Turso's HTTP v2 pipeline endpoint.
type TursoClient struct {
	endpoint string
	token    string
	client   *http.Client
}

func NewTursoClient(databaseURL, authToken string, timeout time.Duration) *TursoClient {
	base := strings.TrimSpace(databaseURL)
	base = strings.TrimPrefix(base, "libsql://")
	if base != "" && !strings.HasPrefix(base, "https://") && !strings.HasPrefix(base, "http://") {
		base = "https://" + base
	}
	base = strings.TrimRight(base, "/")

	return &TursoClient{
		endpoint: base + "/v2/pipeline",
		token:    strings.TrimSpace(authToken),
		client:   &http.Client{Timeout: timeout},
	}
}

func textArg(v string) tursoArg {
	return tursoArg{Type: "text", Value: v}
}

func intArg(v int) tursoArg {
	return tursoArg{Type: "integer", Value: strconv.Itoa(v)}
}

func (tc *TursoClient) executeBatch(ctx context.Context, stmts []tursoStmt) (*tursoPipelineResp, error) {
	if len(stmts) == 0 {
		return &tursoPipelineResp{}, nil
	}

	reqs := make([]tursoRequest, 0, len(stmts)+1)
	for i := range stmts {
		s := stmts[i]
		reqs = append(reqs, tursoRequest{Type: "execute", Stmt: &s})
	}
	reqs = append(reqs, tursoRequest{Type: "close"})

	body, err := json.Marshal(tursoPipelineReq{Requests: reqs})
	if err != nil {
		return nil, fmt.Errorf("marshal turso pipeline: %w", err)
	}

	req, err := http.NewRequestWithContext(ctx, http.MethodPost, tc.endpoint, bytes.NewReader(body))
	if err != nil {
		return nil, fmt.Errorf("build turso request: %w", err)
	}
	req.Header.Set("Authorization", "Bearer "+tc.token)
	req.Header.Set("Content-Type", "application/json")

	resp, err := tc.client.Do(req)
	if err != nil {
		return nil, fmt.Errorf("turso request failed: %w", err)
	}
	defer resp.Body.Close()

	respBody, err := io.ReadAll(io.LimitReader(resp.Body, 8<<20))
	if err != nil {
		return nil, fmt.Errorf("read turso response: %w", err)
	}
	if resp.StatusCode < 200 || resp.StatusCode >= 300 {
		return nil, fmt.Errorf("turso HTTP %d: %s", resp.StatusCode, strings.TrimSpace(string(respBody)))
	}

	var parsed tursoPipelineResp
	if err := json.Unmarshal(respBody, &parsed); err != nil {
		return nil, fmt.Errorf("decode turso response: %w", err)
	}

	for _, item := range parsed.Results {
		if item.Type == "error" && item.Error != nil {
			return &parsed, fmt.Errorf("turso SQL error: %s", item.Error.Message)
		}
	}
	return &parsed, nil
}

func cellString(c tursoCell) string {
	if c.Type == "null" || c.Value == nil {
		return ""
	}
	return fmt.Sprintf("%v", c.Value)
}

func cellInt64(c tursoCell) int64 {
	n, _ := strconv.ParseInt(cellString(c), 10, 64)
	return n
}

// SeedIfEmpty inserts configured seed URLs into crawl_queue when no active rows exist.
func (tc *TursoClient) SeedIfEmpty(ctx context.Context, seeds []string) error {
	if len(seeds) == 0 {
		return nil
	}

	checkResp, err := tc.executeBatch(ctx, []tursoStmt{
		{SQL: `SELECT COUNT(*) AS cnt FROM crawl_queue WHERE status IN ('pending', 'processing')`},
	})
	if err != nil {
		return err
	}

	if len(checkResp.Results) > 0 && checkResp.Results[0].Response != nil && checkResp.Results[0].Response.Result != nil {
		rows := checkResp.Results[0].Response.Result.Rows
		if len(rows) > 0 && len(rows[0]) > 0 && cellInt64(rows[0][0]) > 0 {
			return nil
		}
	}

	stmts := make([]tursoStmt, 0, len(seeds))
	for _, raw := range seeds {
		clean := normalizeAndFilterURL(raw)
		if clean == "" {
			continue
		}
		dom := domainFromURL(clean)
		score, _ := calculatePriorityScore(clean, dom, "", false)
		stmts = append(stmts, tursoStmt{
			SQL: `INSERT OR IGNORE INTO crawl_queue (url, domain, priority, depth, status, scheduled_at, updated_at)
			      VALUES (?, ?, ?, 0, 'pending', datetime('now'), datetime('now'))`,
			Args: []tursoArg{textArg(clean), textArg(dom), intArg(score)},
		})
	}
	_, err = tc.executeBatch(ctx, stmts)
	return err
}

// ClaimBatch releases stale processing locks (>30 minutes) and claims up to limit pending URLs.
func (tc *TursoClient) ClaimBatch(ctx context.Context, limit int) ([]QueueItem, error) {
	if limit <= 0 {
		return nil, nil
	}

	_, _ = tc.executeBatch(ctx, []tursoStmt{
		{SQL: `UPDATE crawl_queue
		       SET status = 'pending', locked_at = NULL, updated_at = datetime('now')
		       WHERE status = 'processing' AND locked_at < datetime('now', '-30 minutes')`},
	})

	selectResp, err := tc.executeBatch(ctx, []tursoStmt{
		{
			SQL: `SELECT id, url, domain, priority, depth, attempts
			      FROM crawl_queue
			      WHERE status = 'pending' AND attempts < 3 AND scheduled_at <= datetime('now')
			      ORDER BY priority DESC, scheduled_at ASC, id ASC
			      LIMIT ?`,
			Args: []tursoArg{intArg(limit)},
		},
	})
	if err != nil {
		return nil, err
	}

	if len(selectResp.Results) == 0 || selectResp.Results[0].Response == nil || selectResp.Results[0].Response.Result == nil {
		return nil, nil
	}

	rows := selectResp.Results[0].Response.Result.Rows
	items := make([]QueueItem, 0, len(rows))
	updateStmts := make([]tursoStmt, 0, len(rows))

	for _, row := range rows {
		if len(row) < 6 {
			continue
		}
		item := QueueItem{
			ID:       cellInt64(row[0]),
			URL:      cellString(row[1]),
			Domain:   cellString(row[2]),
			Priority: int(cellInt64(row[3])),
			Depth:    int(cellInt64(row[4])),
			Attempts: int(cellInt64(row[5])),
		}
		items = append(items, item)
		updateStmts = append(updateStmts, tursoStmt{
			SQL: `UPDATE crawl_queue
			      SET status = 'processing', attempts = attempts + 1, locked_at = datetime('now'), updated_at = datetime('now')
			      WHERE id = ?`,
			Args: []tursoArg{textArg(strconv.FormatInt(item.ID, 10))},
		})
	}

	if len(updateStmts) > 0 {
		if _, err := tc.executeBatch(ctx, updateStmts); err != nil {
			return nil, err
		}
	}

	return items, nil
}

// SavePagesChunk upserts a single batch of pages into Turso Account 1 (pages table).
func (tc *TursoClient) SavePagesChunk(ctx context.Context, pages []PageRecord) error {
	if len(pages) == 0 {
		return nil
	}

	stmts := make([]tursoStmt, 0, len(pages))
	for _, p := range pages {
		boosted := 0
		if p.Boosted {
			boosted = 1
		}
		stmts = append(stmts, tursoStmt{
			SQL: `INSERT INTO pages (url, domain, title, description, keywords, h1, content, language, http_status, boosted, priority_score, crawled_at, updated_at)
			      VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, datetime('now'), datetime('now'))
			      ON CONFLICT(url) DO UPDATE SET
			        domain = excluded.domain,
			        title = excluded.title,
			        description = CASE WHEN excluded.description != '' THEN excluded.description ELSE pages.description END,
			        keywords = CASE WHEN excluded.keywords != '' THEN excluded.keywords ELSE pages.keywords END,
			        h1 = CASE WHEN excluded.h1 != '' THEN excluded.h1 ELSE pages.h1 END,
			        content = CASE WHEN excluded.content != '' THEN excluded.content ELSE pages.content END,
			        language = excluded.language,
			        http_status = excluded.http_status,
			        boosted = MAX(pages.boosted, excluded.boosted),
			        priority_score = excluded.priority_score,
			        crawled_at = datetime('now'),
			        updated_at = datetime('now')`,
			Args: []tursoArg{
				textArg(p.URL),
				textArg(p.Domain),
				textArg(p.Title),
				textArg(p.Description),
				textArg(p.Keywords),
				textArg(p.H1),
				textArg(p.Content),
				textArg(p.Language),
				intArg(p.HTTPStatus),
				intArg(boosted),
				intArg(p.PriorityScore),
			},
		})
	}

	_, err := tc.executeBatch(ctx, stmts)
	return err
}

// EnqueueURLs inserts newly discovered filtered links into crawl_queue.
func (tc *TursoClient) EnqueueURLs(ctx context.Context, entries []QueueItem) error {
	if len(entries) == 0 {
		return nil
	}

	stmts := make([]tursoStmt, 0, len(entries))
	for _, e := range entries {
		stmts = append(stmts, tursoStmt{
			SQL: `INSERT OR IGNORE INTO crawl_queue (url, domain, priority, depth, status, scheduled_at, updated_at)
			      VALUES (?, ?, ?, ?, 'pending', datetime('now'), datetime('now'))`,
			Args: []tursoArg{
				textArg(e.URL),
				textArg(e.Domain),
				intArg(e.Priority),
				intArg(e.Depth),
			},
		})
	}

	const chunkSize = 40
	for i := 0; i < len(stmts); i += chunkSize {
		end := i + chunkSize
		if end > len(stmts) {
			end = len(stmts)
		}
		if _, err := tc.executeBatch(ctx, stmts[i:end]); err != nil {
			return err
		}
	}
	return nil
}

// MarkResults updates queue rows as done or failed/retry after processing.
func (tc *TursoClient) MarkResults(ctx context.Context, results []CrawlResult) error {
	if len(results) == 0 {
		return nil
	}

	stmts := make([]tursoStmt, 0, len(results))
	for _, r := range results {
		idStr := strconv.FormatInt(r.Item.ID, 10)
		if r.Err == nil || r.Skipped {
			stmts = append(stmts, tursoStmt{
				SQL: `UPDATE crawl_queue
				      SET status = 'done', last_error = ?, locked_at = NULL, updated_at = datetime('now')
				      WHERE id = ?`,
				Args: []tursoArg{textArg(func() string {
					if r.Skipped {
						return "skipped: filtered or noindex"
					}
					return ""
				}()), textArg(idStr)},
			})
		} else {
			errMsg := r.Err.Error()
			if len(errMsg) > 300 {
				errMsg = errMsg[:300]
			}
			nextStatus := "pending"
			if r.Item.Attempts+1 >= 3 {
				nextStatus = "failed"
			}
			stmts = append(stmts, tursoStmt{
				SQL: `UPDATE crawl_queue
				      SET status = ?, last_error = ?, locked_at = NULL,
				          scheduled_at = datetime('now', '+15 minutes'), updated_at = datetime('now')
				      WHERE id = ?`,
				Args: []tursoArg{textArg(nextStatus), textArg(errMsg), textArg(idStr)},
			})
		}
	}

	const chunkSize = 40
	for i := 0; i < len(stmts); i += chunkSize {
		end := i + chunkSize
		if end > len(stmts) {
			end = len(stmts)
		}
		if _, err := tc.executeBatch(ctx, stmts[i:end]); err != nil {
			return err
		}
	}
	return nil
}
