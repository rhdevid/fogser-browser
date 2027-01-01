package main

import (
	"net/url"
	"strings"
)

const (
	baseScore          = 100
	tier1Bonus         = 5000
	tier2Bonus         = 2000
	tier3Bonus         = 1500
	homepageBonus      = 3000
	emptyDescPenalty   = -500
)

// Tier 2 high-authority national news & core developer documentation domains.
var tier2Domains = []string{
	"kompas.com",
	"detik.com",
	"tempo.co",
	"github.com",
	"rust-lang.org",
	"developer.mozilla.org",
	"stackoverflow.com",
}

func matchesDomainSuffix(domain, suffix string) bool {
	d := strings.TrimPrefix(strings.ToLower(domain), "www.")
	s := strings.ToLower(suffix)
	return d == s || strings.HasSuffix(d, "."+s)
}

func isTier1Domain(domain string) bool {
	d := strings.TrimPrefix(strings.ToLower(domain), "www.")
	return strings.HasSuffix(d, ".go.id") ||
		strings.HasSuffix(d, ".ac.id") ||
		strings.HasSuffix(d, ".edu") ||
		strings.HasSuffix(d, ".gov") ||
		matchesDomainSuffix(d, "wikipedia.org")
}

func isTier2Domain(domain string) bool {
	for _, candidate := range tier2Domains {
		if matchesDomainSuffix(domain, candidate) {
			return true
		}
	}
	return false
}

func isTier3Domain(domain string) bool {
	d := strings.TrimPrefix(strings.ToLower(domain), "www.")
	return strings.HasSuffix(d, ".co.id") ||
		strings.HasSuffix(d, ".or.id") ||
		strings.HasSuffix(d, ".id")
}

// calculatePriorityScore computes the authority priority score and verified/boosted flag
// for a crawled page or discovered queue URL.
//
// Scoring rules:
//   - Base score:             100
//   - Tier 1 (.go.id/.ac.id/.edu/.gov/wikipedia.org): +5000
//   - Tier 2 (major news & core dev docs):            +2000
//   - Tier 3 (other Indonesian domains .id/.co.id):   +1500
//   - Root / short-path homepage bonus (< 35 chars):  +3000
//   - Empty meta description penalty:                 -500
func calculatePriorityScore(rawURL, domain, description string, checkDescription bool) (score int, boosted bool) {
	score = baseScore
	d := strings.TrimPrefix(strings.ToLower(domain), "www.")

	switch {
	case isTier1Domain(d):
		score += tier1Bonus
		boosted = true
	case isTier2Domain(d):
		score += tier2Bonus
	case isTier3Domain(d):
		score += tier3Bonus
	}

	if strings.Contains(d, "fogser") || strings.Contains(d, "rhdev") {
		boosted = true
	}

	if parsed, err := url.Parse(rawURL); err == nil {
		p := parsed.Path
		if p == "" || p == "/" || len(p) < 35 {
			score += homepageBonus
		}
	}

	if checkDescription && strings.TrimSpace(description) == "" {
		score += emptyDescPenalty
	}

	return score, boosted
}
