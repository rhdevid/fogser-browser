package main

import "strings"

var verifiedDomains = map[string]bool{
	"fogser.aurvezly.biz.id":    true,
	"developer.mozilla.org":     true,
	"doc.rust-lang.org":         true,
	"go.dev":                    true,
	"react.dev":                 true,
	"developers.cloudflare.com": true,
	"docs.turso.tech":           true,
}

func scorePage(domain string, title string, description string, depth int) (bool, float64) {
	d := normalizeDomain(domain)
	boosted := verifiedDomains[d] || strings.HasSuffix(d, ".aurvezly.biz.id")

	score := 10.0 - float64(depth)*1.5
	if score < 1.0 {
		score = 1.0
	}
	if boosted {
		score += 50.0
	}
	if strings.HasSuffix(d, ".gov") || strings.HasSuffix(d, ".go.id") || strings.HasSuffix(d, ".edu") || strings.HasSuffix(d, ".ac.id") {
		score += 18.0
	}
	if strings.HasSuffix(d, ".org") {
		score += 6.0
	}
	if len(strings.TrimSpace(title)) >= 8 {
		score += 4.0
	}
	if len(strings.TrimSpace(description)) >= 40 {
		score += 6.0
	}
	return boosted, score
}
