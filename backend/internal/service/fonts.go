package service

import (
	"encoding/json"
	"net/http"
	"strings"
	"sync"
	"time"
)

// FontEntry is one family in the catalog served to the client.
type FontEntry struct {
	Family   string `json:"family"`
	Category string `json:"category"`
}

// FontService proxies the Google Fonts metadata catalog server-side —
// browsers cannot fetch it cross-origin — and caches it in memory.
type FontService struct {
	mu        sync.RWMutex
	entries   []FontEntry
	fetchedAt time.Time
	client    *http.Client
	fallback  []FontEntry
}

func NewFontService() *FontService {
	return &FontService{
		client:   &http.Client{Timeout: 10 * time.Second},
		fallback: fallbackFonts(),
	}
}

type gfMetadata struct {
	FamilyMetadataList []struct {
		Family   string `json:"family"`
		Category string `json:"category"`
	} `json:"familyMetadataList"`
}

const fontsMetadataURL = "https://fonts.google.com/metadata/fonts"
const fontsCacheTTL = 24 * time.Hour

// Catalog returns the cached catalog, refreshing it when stale. If the
// upstream fetch fails the last good catalog — or a curated fallback —
// is served instead, so the picker is never empty.
func (s *FontService) Catalog() []FontEntry {
	s.mu.RLock()
	fresh := time.Since(s.fetchedAt) < fontsCacheTTL && len(s.entries) > 0
	cached := s.entries
	s.mu.RUnlock()
	if fresh {
		return cached
	}

	entries, err := s.fetch()
	if err != nil {
		if len(cached) > 0 {
			return cached
		}
		return s.fallback
	}
	s.mu.Lock()
	s.entries = entries
	s.fetchedAt = time.Now()
	s.mu.Unlock()
	return entries
}

func (s *FontService) fetch() ([]FontEntry, error) {
	resp, err := s.client.Get(fontsMetadataURL)
	if err != nil {
		return nil, err
	}
	defer resp.Body.Close()
	var meta gfMetadata
	if err := json.NewDecoder(resp.Body).Decode(&meta); err != nil {
		return nil, err
	}
	out := make([]FontEntry, 0, len(meta.FamilyMetadataList))
	for _, f := range meta.FamilyMetadataList {
		if f.Family == "" {
			continue
		}
		out = append(out, FontEntry{
			Family:   f.Family,
			Category: normalizeCategory(f.Category),
		})
	}
	if len(out) == 0 {
		return nil, http.ErrNoLocation
	}
	return out, nil
}

func normalizeCategory(category string) string {
	switch strings.ToLower(category) {
	case "serif":
		return "serif"
	case "display":
		return "display"
	case "handwriting":
		return "handwriting"
	case "monospace":
		return "mono"
	default:
		return "sans"
	}
}

// fallbackFonts is the curated offline catalog — enough breadth that the
// picker stays useful when the machine has no network path to Google.
func fallbackFonts() []FontEntry {
	names := []struct{ family, category string }{
		{"Inter", "sans"}, {"Montserrat", "sans"}, {"Poppins", "sans"}, {"Roboto", "sans"},
		{"Open Sans", "sans"}, {"Lato", "sans"}, {"Oswald", "sans"}, {"Raleway", "sans"},
		{"Nunito", "sans"}, {"Work Sans", "sans"}, {"Playfair Display", "serif"}, {"Merriweather", "serif"},
		{"Lora", "serif"}, {"Space Grotesk", "sans"}, {"Lobster", "display"}, {"Bebas Neue", "display"},
		{"Dancing Script", "handwriting"}, {"Pacifico", "handwriting"}, {"Caveat", "handwriting"},
		{"Roboto Mono", "mono"}, {"IBM Plex Mono", "mono"}, {"DM Sans", "sans"}, {"DM Serif Display", "serif"},
	}
	out := make([]FontEntry, len(names))
	for i, n := range names {
		out[i] = FontEntry{Family: n.family, Category: n.category}
	}
	return out
}
