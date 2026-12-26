// Package assets proxies third-party media catalogs server-side — keys never
// reach the browser, and provider responses are normalized into one shape so
// the frontend never cares which catalog answered.
package assets

import (
	"context"
	"encoding/json"
	"fmt"
	"net/http"
	"net/url"
	"time"
)

// Asset is the provider-agnostic unit the panel renders and users insert.
type Asset struct {
	ID       string `json:"id"`
	Type     string `json:"type"` // photo | illustration | vector | gif | video
	ThumbURL string `json:"thumbUrl"`
	FullURL  string `json:"fullUrl"`
	Width    int    `json:"width"`
	Height   int    `json:"height"`
	Author   string `json:"author"`
	Source   string `json:"source"` // pixabay — the attribution caption key
}

// PixabayClient searches the Pixabay catalog. The default tier allows
// 100 requests/minute and requires responses to be cached 24h — handled
// by the wrapping Cache, not here.
type PixabayClient struct {
	key    string
	client *http.Client
}

func NewPixabayClient(key string) *PixabayClient {
	return &PixabayClient{
		key:    key,
		client: &http.Client{Timeout: 12 * time.Second},
	}
}

// Configured reports whether a usable key exists — the feature degrades
// gracefully in the UI when it does not.
func (p *PixabayClient) Configured() bool { return p.key != "" }

type pixabayImageHit struct {
	ID         int    `json:"id"`
	Type       string `json:"type"` // photo | illustration | vector/svg — pixabay's own tag
	User       string `json:"user"`
	PreviewURL string `json:"previewURL"`
	WebURL     string `json:"webformatURL"`
	WebWidth   int    `json:"webformatWidth"`
	WebHeight  int    `json:"webformatHeight"`
}

type pixabayImageResponse struct {
	Hits []pixabayImageHit `json:"hits"`
}

type pixabayVideoHit struct {
	ID   int    `json:"id"`
	User string `json:"user"`
	Type string `json:"type"` // film | animation
	// pixabay nests renditions under videos.{large,medium,small,tiny}
	Videos map[string]struct {
		URL       string `json:"url"`
		Width     int    `json:"width"`
		Height    int    `json:"height"`
		Thumbnail string `json:"thumbnail"`
	} `json:"videos"`
}

type pixabayVideoResponse struct {
	Hits []pixabayVideoHit `json:"hits"`
}

// SearchImages queries photos/illustrations/vectors. assetType may be
// "photo", "illustration", "vector" or "all" (mixed). GIFs ride the same
// endpoint — pixabay serves them as images with gif mime at full size.
func (p *PixabayClient) SearchImages(ctx context.Context, query, assetType string, page int) ([]Asset, error) {
	if !p.Configured() {
		return nil, fmt.Errorf("pixabay key not configured")
	}
	if page < 1 {
		page = 1
	}
	q := url.Values{}
	q.Set("key", p.key)
	q.Set("q", query)
	q.Set("per_page", "30")
	q.Set("page", fmt.Sprint(page))
	q.Set("safesearch", "true")
	if assetType != "" && assetType != "all" && assetType != "gif" {
		q.Set("image_type", assetType)
	}
	req, err := http.NewRequestWithContext(ctx, http.MethodGet, "https://pixabay.com/api/?"+q.Encode(), nil)
	if err != nil {
		return nil, err
	}
	resp, err := p.client.Do(req)
	if err != nil {
		return nil, err
	}
	defer resp.Body.Close()
	if resp.StatusCode != http.StatusOK {
		return nil, fmt.Errorf("pixabay upstream %d", resp.StatusCode)
	}
	var decoded pixabayImageResponse
	if err := json.NewDecoder(resp.Body).Decode(&decoded); err != nil {
		return nil, err
	}
	out := make([]Asset, 0, len(decoded.Hits))
	for _, hit := range decoded.Hits {
		kind := hit.Type
		if kind == "" {
			kind = "photo"
		}
		if kind == "vector/svg" {
			kind = "vector"
		}
		out = append(out, Asset{
			ID:       fmt.Sprint(hit.ID),
			Type:     kind,
			ThumbURL: hit.PreviewURL,
			FullURL:  hit.WebURL,
			Width:    hit.WebWidth,
			Height:   hit.WebHeight,
			Author:   hit.User,
			Source:   "pixabay",
		})
	}
	return out, nil
}

// SearchVideos queries the video catalog. The medium rendition balances
// quality against payload for canvas playback.
func (p *PixabayClient) SearchVideos(ctx context.Context, query, videoType string, page int) ([]Asset, error) {
	if !p.Configured() {
		return nil, fmt.Errorf("pixabay key not configured")
	}
	if page < 1 {
		page = 1
	}
	q := url.Values{}
	q.Set("key", p.key)
	q.Set("q", query)
	q.Set("per_page", "24")
	q.Set("page", fmt.Sprint(page))
	q.Set("safesearch", "true")
	if videoType != "" && videoType != "all" {
		q.Set("video_type", videoType)
	}
	req, err := http.NewRequestWithContext(ctx, http.MethodGet, "https://pixabay.com/api/videos/?"+q.Encode(), nil)
	if err != nil {
		return nil, err
	}
	resp, err := p.client.Do(req)
	if err != nil {
		return nil, err
	}
	defer resp.Body.Close()
	if resp.StatusCode != http.StatusOK {
		return nil, fmt.Errorf("pixabay upstream %d", resp.StatusCode)
	}
	var decoded pixabayVideoResponse
	if err := json.NewDecoder(resp.Body).Decode(&decoded); err != nil {
		return nil, err
	}
	out := make([]Asset, 0, len(decoded.Hits))
	for _, hit := range decoded.Hits {
		// tiny is the only canvas-viable weight: modern uploads run
		// 75MB+ even at "small". playback streams progressively, so
		// 720p-class tiny renders crisp at any plausible element size
		rendition, ok := hit.Videos["tiny"]
		if !ok || rendition.URL == "" {
			rendition = hit.Videos["small"]
		}
		if rendition.URL == "" {
			continue
		}
		kind := "video"
		if hit.Type == "animation" {
			kind = "gif"
		}
		thumb := rendition.Thumbnail
		if thumb == "" {
			thumb = hit.Videos["medium"].Thumbnail
		}
		out = append(out, Asset{
			ID:       fmt.Sprint(hit.ID),
			Type:     kind,
			ThumbURL: thumb,
			FullURL:  rendition.URL,
			Width:    rendition.Width,
			Height:   rendition.Height,
			Author:   hit.User,
			Source:   "pixabay",
		})
	}
	return out, nil
}
