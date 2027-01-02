package main

import (
	"bytes"
	"encoding/json"
	"fmt"
	"io"
	"net/http"
	"strconv"
	"strings"
	"time"
)

type TursoClient struct {
	BaseURL string
	Token   string
	HTTP    *http.Client
}

type tursoArg struct {
	Type  string `json:"type"`
	Value string `json:"value"`
}

type tursoStmt struct {
	SQL  string     `json:"sql"`
	Args []tursoArg `json:"args,omitempty"`
}

type tursoReqItem struct {
	Type string     `json:"type"`
	Stmt *tursoStmt `json:"stmt,omitempty"`
}

type tursoPipelineReq struct {
	Requests []tursoReqItem `json:"requests"`
}

type tursoCol struct {
	Name string `json:"name"`
}

type tursoCell struct {
	Type  string `json:"type"`
	Value any    `json:"value"`
}

type tursoExecResult struct {
	Cols []tursoCol    `json:"cols"`
	Rows [][]tursoCell `json:"rows"`
}

type tursoRespItem struct {
	Type     string `json:"type"`
	Response struct {
		Result tursoExecResult `json:"result"`
	} `json:"response"`
	Error *struct {
		Message string `json:"message"`
	} `json:"error"`
}

type tursoPipelineResp struct {
	Results []tursoRespItem `json:"results"`
}

func newTursoClient(rawURL string, token string) *TursoClient {
	base := strings.TrimRight(strings.TrimSpace(rawURL), "/")
	if strings.HasPrefix(strings.ToLower(base), "libsql://") {
		base = "https://" + base[len("libsql://"):]
	}
	return &TursoClient{
		BaseURL: base,
		Token:   strings.TrimSpace(token),
		HTTP: &http.Client{
			Timeout: 20 * time.Second,
		},
	}
}

func textArg(v string) tursoArg {
	return tursoArg{Type: "text", Value: v}
}

func intArg(v int64) tursoArg {
	return tursoArg{Type: "integer", Value: strconv.FormatInt(v, 10)}
}

func floatArg(v float64) tursoArg {
	return tursoArg{Type: "float", Value: strconv.FormatFloat(v, 'f', 4, 64)}
}

func cellString(c tursoCell) string {
	if c.Value == nil {
		return ""
	}
	switch v := c.Value.(type) {
	case string:
		return v
	case float64:
		return strconv.FormatFloat(v, 'f', -1, 64)
	default:
		return fmt.Sprintf("%v", v)
	}
}

func cellInt64(c tursoCell) int64 {
	s := cellString(c)
	n, _ := strconv.ParseInt(s, 10, 64)
	return n
}

func (c *TursoClient) executeBatch(stmts []tursoStmt) ([]tursoExecResult, error) {
	if len(stmts) == 0 {
		return nil, nil
	}
	reqs := make([]tursoReqItem, 0, len(stmts)+1)
	for i := range stmts {
		reqs = append(reqs, tursoReqItem{Type: "execute", Stmt: &stmts[i]})
	}
	reqs = append(reqs, tursoReqItem{Type: "close"})

	payload, err := json.Marshal(tursoPipelineReq{Requests: reqs})
	if err != nil {
		return nil, err
	}

	req, err := http.NewRequest(http.MethodPost, c.BaseURL+"/v2/pipeline", bytes.NewReader(payload))
	if err != nil {
		return nil, err
	}
	req.Header.Set("Authorization", "Bearer "+c.Token)
	req.Header.Set("Content-Type", "application/json")

	resp, err := c.HTTP.Do(req)
	if err != nil {
		return nil, err
	}
	defer resp.Body.Close()

	body, err := io.ReadAll(io.LimitReader(resp.Body, 4<<20))
	if err != nil {
		return nil, err
	}
	if resp.StatusCode < 200 || resp.StatusCode >= 300 {
		return nil, fmt.Errorf("turso HTTP %d: %s", resp.StatusCode, strings.TrimSpace(string(body)))
	}

	var parsed tursoPipelineResp
	if err := json.Unmarshal(body, &parsed); err != nil {
		return nil, err
	}

	results := make([]tursoExecResult, 0, len(stmts))
	for i := 0; i < len(stmts) && i < len(parsed.Results); i++ {
		item := parsed.Results[i]
		if item.Error != nil && item.Error.Message != "" {
			return nil, fmt.Errorf("turso SQL error: %s", item.Error.Message)
		}
		results = append(results, item.Response.Result)
	}
	return results, nil
}

func (c *TursoClient) ResetStaleProcessing() error {
	_, err := c.executeBatch([]tursoStmt{
		{
			SQL: `UPDATE crawl_queue
			      SET status = 'pending', locked_at = NULL, updated_at = CURRENT_TIMESTAMP
			      WHERE status = 'processing'
			        AND (locked_at IS NULL OR locked_at < datetime('now', '-30 minutes'))`,
		},
	})
	return err
}

func (c *TursoClient) EnqueueURLs(urls []string, depth int, priority int) error {
	stmts := make([]tursoStmt, 0, len(urls))
	for _, raw := range urls {
		norm, domain, ok := normalizeURL(raw, nil)
		if !ok {
			continue
		}
		stmts = append(stmts, tursoStmt{
			SQL:  `INSERT OR IGNORE INTO crawl_queue (url, domain, depth, priority, status) VALUES (?1, ?2, ?3, ?4, 'pending')`,
			Args: []tursoArg{textArg(norm), textArg(domain), intArg(int64(depth)), intArg(int64(priority))},
		})
	}
	const chunk = 50
	for i := 0; i < len(stmts); i += chunk {
		end := i + chunk
		if end > len(stmts) {
			end = len(stmts)
		}
		if _, err := c.executeBatch(stmts[i:end]); err != nil {
			return err
		}
	}
	return nil
}

func (c *TursoClient) ClaimBatch(limit int) ([]QueueItem, error) {
	results, err := c.executeBatch([]tursoStmt{
		{
			SQL: `SELECT id, url, domain, depth, priority, attempts
			      FROM crawl_queue
			      WHERE status = 'pending' AND attempts < 3
			      ORDER BY priority DESC, depth ASC, id ASC
			      LIMIT ?1`,
			Args: []tursoArg{intArg(int64(limit))},
		},
	})
	if err != nil || len(results) == 0 {
		return nil, err
	}

	items := make([]QueueItem, 0, len(results[0].Rows))
	markStmts := make([]tursoStmt, 0, len(results[0].Rows))
	for _, row := range results[0].Rows {
		if len(row) < 6 {
			continue
		}
		it := QueueItem{
			ID:       cellInt64(row[0]),
			URL:      cellString(row[1]),
			Domain:   cellString(row[2]),
			Depth:    int(cellInt64(row[3])),
			Priority: int(cellInt64(row[4])),
			Attempts: int(cellInt64(row[5])),
		}
		items = append(items, it)
		markStmts = append(markStmts, tursoStmt{
			SQL: `UPDATE crawl_queue
			      SET status = 'processing', attempts = attempts + 1,
			          locked_at = CURRENT_TIMESTAMP, updated_at = CURRENT_TIMESTAMP
			      WHERE id = ?1`,
			Args: []tursoArg{intArg(it.ID)},
		})
	}

	const chunk = 50
	for i := 0; i < len(markStmts); i += chunk {
		end := i + chunk
		if end > len(markStmts) {
			end = len(markStmts)
		}
		if _, err := c.executeBatch(markStmts[i:end]); err != nil {
			return nil, err
		}
	}
	return items, nil
}

func (c *TursoClient) MarkQueueResults(outcomes []CrawlOutcome) error {
	stmts := make([]tursoStmt, 0, len(outcomes))
	for _, out := range outcomes {
		if out.ErrMessage == "" {
			stmts = append(stmts, tursoStmt{
				SQL: `UPDATE crawl_queue
				      SET status = 'done', last_error = '', locked_at = NULL, updated_at = CURRENT_TIMESTAMP
				      WHERE id = ?1`,
				Args: []tursoArg{intArg(out.Item.ID)},
			})
		} else {
			nextStatus := "pending"
			if out.Item.Attempts+1 >= 3 {
				nextStatus = "failed"
			}
			errMsg := out.ErrMessage
			if len(errMsg) > 300 {
				errMsg = errMsg[:300]
			}
			stmts = append(stmts, tursoStmt{
				SQL: `UPDATE crawl_queue
				      SET status = ?1, last_error = ?2, locked_at = NULL, updated_at = CURRENT_TIMESTAMP
				      WHERE id = ?3`,
				Args: []tursoArg{textArg(nextStatus), textArg(errMsg), intArg(out.Item.ID)},
			})
		}
	}
	const chunk = 50
	for i := 0; i < len(stmts); i += chunk {
		end := i + chunk
		if end > len(stmts) {
			end = len(stmts)
		}
		if _, err := c.executeBatch(stmts[i:end]); err != nil {
			return err
		}
	}
	return nil
}

func (c *TursoClient) UpsertPages(pages []CrawledPage) error {
	if len(pages) == 0 {
		return nil
	}
	stmts := make([]tursoStmt, 0, len(pages))
	for _, p := range pages {
		boostedInt := int64(0)
		if p.Boosted {
			boostedInt = 1
		}
		stmts = append(stmts, tursoStmt{
			SQL: `INSERT INTO pages (url, domain, title, description, boosted, authority, updated_at)
			      VALUES (?1, ?2, ?3, ?4, ?5, ?6, CURRENT_TIMESTAMP)
			      ON CONFLICT(url) DO UPDATE SET
			        domain = excluded.domain,
			        title = excluded.title,
			        description = excluded.description,
			        boosted = excluded.boosted,
			        authority = excluded.authority,
			        updated_at = CURRENT_TIMESTAMP`,
			Args: []tursoArg{
				textArg(p.URL),
				textArg(p.Domain),
				textArg(p.Title),
				textArg(p.Description),
				intArg(boostedInt),
				floatArg(p.Authority),
			},
		})
	}
	const chunk = 40
	for i := 0; i < len(stmts); i += chunk {
		end := i + chunk
		if end > len(stmts) {
			end = len(stmts)
		}
		if _, err := c.executeBatch(stmts[i:end]); err != nil {
			return err
		}
	}
	return nil
}
