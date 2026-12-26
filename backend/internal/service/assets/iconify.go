package assets

import (
	"context"
	"encoding/json"
	"fmt"
	"io"
	"net/http"
	"net/url"
	"strings"
	"time"
)

// IconifyClient searches the unified open-source icon catalog. Two base URLs
// are tried in order — the self-hosted instance first (unlimited, zero
// external dependency), the public API as fallback — so production degrades
// to public instead of breaking if the container is down.
type IconifyClient struct {
	bases  []string
	client *http.Client
}

func NewIconifyClient(selfHosted string) *IconifyClient {
	bases := []string{}
	if selfHosted != "" {
		bases = append(bases, strings.TrimRight(selfHosted, "/"))
	}
	bases = append(bases, "https://api.iconify.design")
	return &IconifyClient{
		bases:  bases,
		client: &http.Client{Timeout: 8 * time.Second},
	}
}

// IconResult is one searchable icon — prefix:name identifies it across all
// of iconify (e.g. "mdi:home"). SVG bytes are fetched lazily on insert.
type IconResult struct {
	Prefix string `json:"prefix"`
	Name   string `json:"name"`
	Full   string `json:"full"` // prefix:name — the picker passes this back for the svg
}

type iconifySearchResponse struct {
	Icons []string `json:"icons"`
}

func (c *IconifyClient) get(ctx context.Context, path string) ([]byte, error) {
	var lastErr error
	for _, base := range c.bases {
		req, err := http.NewRequestWithContext(ctx, http.MethodGet, base+path, nil)
		if err != nil {
			return nil, err
		}
		resp, err := c.client.Do(req)
		if err != nil {
			lastErr = err
			continue
		}
		body, err := io.ReadAll(io.LimitReader(resp.Body, 1<<20))
		resp.Body.Close()
		if resp.StatusCode != http.StatusOK {
			lastErr = fmt.Errorf("iconify upstream %d", resp.StatusCode)
			continue
		}
		if err != nil {
			lastErr = err
			continue
		}
		return body, nil
	}
	return nil, lastErr
}

// SearchIcons matches iconify's /search — prefix filtering keeps results
// consistent in style when the picker scopes to a set.
func (c *IconifyClient) SearchIcons(ctx context.Context, query string, limit, start int) ([]IconResult, error) {
	if limit <= 0 || limit > 96 {
		limit = 48
	}
	q := url.Values{}
	q.Set("query", query)
	q.Set("limit", fmt.Sprint(limit))
	if start > 0 {
		q.Set("start", fmt.Sprint(start))
	}
	body, err := c.get(ctx, "/search?"+q.Encode())
	if err != nil {
		return nil, err
	}
	var decoded iconifySearchResponse
	if err := json.Unmarshal(body, &decoded); err != nil {
		return nil, err
	}
	out := make([]IconResult, 0, len(decoded.Icons))
	for _, full := range decoded.Icons {
		prefix, name, ok := strings.Cut(full, ":")
		if !ok {
			continue
		}
		out = append(out, IconResult{Prefix: prefix, Name: name, Full: full})
	}
	return out, nil
}

// IconSVG fetches the vector bytes for one icon — /{prefix}/{name}.svg is
// iconify's render endpoint, height unconstrained so the canvas scales it.
func (c *IconifyClient) IconSVG(ctx context.Context, prefix, name string) ([]byte, error) {
	for _, s := range []string{prefix, name} {
		if strings.ContainsAny(s, "/\\") || s == "" {
			return nil, fmt.Errorf("invalid icon identifier")
		}
	}
	return c.get(ctx, fmt.Sprintf("/%s/%s.svg?height=none", prefix, name))
}
