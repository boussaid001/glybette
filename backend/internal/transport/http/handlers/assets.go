package handlers

import (
	"crypto/sha256"
	"encoding/hex"
	"encoding/json"
	"fmt"
	"io"
	"net/http"
	"net/url"
	"strconv"
	"strings"
	"time"

	"github.com/gin-gonic/gin"

	"glybette.com/backend/internal/service"
	mw "glybette.com/backend/internal/transport/http/middleware"
	"glybette.com/backend/internal/service/assets"
)

// AssetsHandler exposes the media catalogs. Search responses are cached 24h
// (a Pixabay terms requirement and a quota shield); acquisition downloads the
// bytes into local storage so canvas rendering and exports never depend on
// external CDN uptime — Pixabay's no-permanent-hotlinking rule made flesh.
type AssetsHandler struct {
	pixabay *assets.PixabayClient
	iconify *assets.IconifyClient
	sets    *assets.IconSetStore
	cache   *assets.Cache
	uploads *service.UploadService
	client  *http.Client
	// dedup map: source-url hash -> local media id, so re-inserting the same
	// asset never downloads twice
	acquired    map[string]string
	acquireLock chan struct{}
}

func NewAssetsHandler(pixabay *assets.PixabayClient, iconify *assets.IconifyClient, sets *assets.IconSetStore, cache *assets.Cache, uploads *service.UploadService) *AssetsHandler {
	return &AssetsHandler{
		pixabay:     pixabay,
		iconify:     iconify,
		sets:        sets,
		cache:       cache,
		uploads:     uploads,
		client:      &http.Client{Timeout: 30 * time.Second},
		acquired:    map[string]string{},
		acquireLock: make(chan struct{}, 1),
	}
}

func (h *AssetsHandler) Search(c *gin.Context) {
	query := strings.TrimSpace(c.Query("q"))
	kind := c.DefaultQuery("type", "all")
	page, _ := strconv.Atoi(c.DefaultQuery("page", "1"))
	if query == "" {
		// curated landing rows — real queries against popular categories,
		// themselves cached, so the empty state costs nothing upstream
		query = map[string]string{
			"photo": "nature", "illustration": "background", "vector": "ornament",
			"gif": "animation", "video": "nature", "all": "background",
		}[kind]
		if query == "" {
			query = "background"
		}
	}
	if !h.pixabay.Configured() {
		c.JSON(http.StatusOK, gin.H{"assets": []assets.Asset{}, "configured": false})
		return
	}

	cacheKey := []string{"px", kind, query, fmt.Sprint(page)}
	if raw, ok := h.cache.Get(cacheKey...); ok {
		var hits []assets.Asset
		if json.Unmarshal(raw, &hits) == nil {
			c.JSON(http.StatusOK, gin.H{"assets": hits, "configured": true})
			return
		}
	}

	var hits []assets.Asset
	var err error
	switch kind {
	case "video":
		hits, err = h.pixabay.SearchVideos(c.Request.Context(), query, "film", page)
	case "gif":
		// gifs are short looping animations — pixabay catalogs them in the
		// video endpoint, which is also how they play smoothest on canvas
		hits, err = h.pixabay.SearchVideos(c.Request.Context(), query, "animation", page)
	default:
		hits, err = h.pixabay.SearchImages(c.Request.Context(), query, kind, page)
	}
	if err != nil {
		c.JSON(http.StatusBadGateway, gin.H{"error": "catalog unreachable"})
		return
	}
	if raw, merr := json.Marshal(hits); merr == nil {
		h.cache.Set(raw, cacheKey...)
	}
	c.JSON(http.StatusOK, gin.H{"assets": hits, "configured": true})
}

func (h *AssetsHandler) SearchIcons(c *gin.Context) {
	query := strings.TrimSpace(c.Query("q"))
	if query == "" {
		c.JSON(http.StatusBadRequest, gin.H{"error": "query required"})
		return
	}
	limit, _ := strconv.Atoi(c.DefaultQuery("limit", "48"))
	start, _ := strconv.Atoi(c.DefaultQuery("start", "0"))

	type payload struct {
		Icons []assets.IconResult `json:"icons"`
		Total int                 `json:"total"`
	}
	// no response caching here, deliberately: the corpus grows as sets warm,
	// and local search is pure in-memory computation — caching would only
	// serve stale shallower results while adding nothing
	icons, total := h.sets.Search(query, limit, start)

	// while the corpus warms (or for genuinely exotic queries) local coverage
	// is thin — merge upstream results rather than showing users an empty or
	// sparse grid. upstream failure is non-fatal: local results still serve.
	// merged icons often name sets we lack, and the batch svg fetch then
	// lazily downloads them — upstream doubles as corpus discovery
	if start == 0 && len(icons) < limit {
		if upstream, err := h.iconify.SearchIcons(c.Request.Context(), query, limit, 0); err == nil {
			seen := make(map[string]bool, len(icons))
			for _, ic := range icons {
				seen[ic.Full] = true
			}
			for _, ic := range upstream {
				if !seen[ic.Full] {
					icons = append(icons, ic)
				}
			}
			if len(icons) > total {
				total = len(icons)
			}
		}
	}
	c.JSON(http.StatusOK, payload{Icons: icons, Total: total})
}

func (h *AssetsHandler) IconSVG(c *gin.Context) {
	prefix, name := c.Param("prefix"), c.Param("name")
	// local generation from the npm-cdn-mirrored set data — the public api
	// rate-limits aggressively and the data is immutable open data anyway
	if body, err := h.sets.SVG(c.Request.Context(), prefix, name); err == nil {
		c.Header("Cache-Control", "public, max-age=604800")
		c.Data(http.StatusOK, "image/svg+xml", body)
		return
	}
	body, err := h.iconify.IconSVG(c.Request.Context(), prefix, name)
	if err != nil {
		c.JSON(http.StatusBadGateway, gin.H{"error": "icon unreachable"})
		return
	}
	c.Header("Cache-Control", "public, max-age=86400")
	c.Data(http.StatusOK, "image/svg+xml", body)
}

// IconsBatch renders a whole picker grid in one round trip — the panel posts
// the search results once and receives every svg, replacing the 48 parallel
// upstream fetches that exhausted the public api's rate limit.
func (h *AssetsHandler) IconsBatch(c *gin.Context) {
	var body struct {
		Icons []string `json:"icons"`
	}
	if err := c.ShouldBindJSON(&body); err != nil || len(body.Icons) == 0 {
		c.JSON(http.StatusBadRequest, gin.H{"error": "icons required"})
		return
	}
	if len(body.Icons) > 96 {
		body.Icons = body.Icons[:96]
	}
	c.JSON(http.StatusOK, gin.H{"svgs": h.sets.BatchSVG(c.Request.Context(), body.Icons)})
}

func filepathExt(p string) string {
	if i := strings.LastIndex(p, "."); i >= 0 && len(p)-i <= 6 {
		return p[i:]
	}
	return ""
}

// Acquire downloads an upstream asset into local storage — the moment a user
// actually places it in a design. Idempotent per URL: re-inserts reuse the
// stored copy, so heavy media crosses the network once ever.
func (h *AssetsHandler) Acquire(c *gin.Context) {
	var body struct {
		URL  string `json:"url"`
		Name string `json:"name"`
	}
	if err := c.ShouldBindJSON(&body); err != nil || body.URL == "" {
		c.JSON(http.StatusBadRequest, gin.H{"error": "url required"})
		return
	}
	parsed, err := url.Parse(body.URL)
	if err != nil || (parsed.Scheme != "https" && parsed.Scheme != "http") {
		c.JSON(http.StatusBadRequest, gin.H{"error": "invalid url"})
		return
	}
	// upstream allowlist — acquisition is a server-side fetch, so the host
	// set is pinned to the catalogs we integrate rather than open-proxying
	host := strings.ToLower(parsed.Hostname())
	allowed := strings.HasSuffix(host, "pixabay.com") ||
		strings.HasSuffix(host, "pximg.net") ||
		strings.HasSuffix(host, "iconify.design") ||
		strings.HasSuffix(host, "cdn.pixabay.com")
	if !allowed {
		c.JSON(http.StatusBadRequest, gin.H{"error": "host not acquirable"})
		return
	}

	sum := sha256.Sum256([]byte(body.URL))
	key := hex.EncodeToString(sum[:16])

	h.acquireLock <- struct{}{}
	if existing, ok := h.acquired[key]; ok {
		<-h.acquireLock
		c.JSON(http.StatusOK, gin.H{"id": existing, "url": "/api/v1/media/" + existing})
		return
	}

	resp, err := h.client.Get(body.URL) //nolint:bodyclose — closed below
	if err != nil {
		<-h.acquireLock
		c.JSON(http.StatusBadGateway, gin.H{"error": "download failed"})
		return
	}
	if resp.ContentLength > 64<<20 {
		resp.Body.Close()
		<-h.acquireLock
		c.JSON(http.StatusBadRequest, gin.H{"error": "media too large"})
		return
	}
	data, err := io.ReadAll(io.LimitReader(resp.Body, 65<<20))
	resp.Body.Close()
	if err != nil || resp.StatusCode != http.StatusOK {
		<-h.acquireLock
		c.JSON(http.StatusBadGateway, gin.H{"error": "download failed"})
		return
	}

	owner := ""
	if raw, ok := c.Get("claims"); ok {
		if claims, ok := raw.(*mw.Claims); ok {
			owner = claims.UserID
		}
	}
	name := body.Name
	if name == "" {
		name = "asset"
	}
	// mime verification leans on the filename for formats without magic bytes
	// (svg) — carry the upstream extension across when the caller didn't
	if ext := strings.ToLower(filepathExt(parsed.Path)); ext != "" && !strings.HasSuffix(strings.ToLower(name), ext) {
		name += ext
	}
	stored, err := h.uploads.StoreBytes(c.Request.Context(), owner, name, data)
	<-h.acquireLock
	if err != nil {
		c.JSON(http.StatusBadGateway, gin.H{"error": "unsupported media bytes"})
		return
	}
	h.acquired[key] = stored.ID
	c.JSON(http.StatusOK, gin.H{"id": stored.ID, "url": "/api/v1/media/" + stored.ID})
}

// Stream proxies upstream media bytes live — same-origin playback for video,
// which solves two hard problems at once: pixabay's cdn sends no CORS headers
// (so crossOrigin-anonymous playback fails outright) and serves mp4s as
// binary/octet-stream (so even permissive playback can choke). Range headers
// pass through both ways so trim seeking stays instant.
func (h *AssetsHandler) Stream(c *gin.Context) {
	raw := c.Query("url")
	parsed, err := url.Parse(raw)
	if err != nil || (parsed.Scheme != "https" && parsed.Scheme != "http") {
		c.JSON(http.StatusBadRequest, gin.H{"error": "invalid url"})
		return
	}
	host := strings.ToLower(parsed.Hostname())
	if !strings.HasSuffix(host, "pixabay.com") && !strings.HasSuffix(host, "cdn.pixabay.com") {
		c.JSON(http.StatusBadRequest, gin.H{"error": "host not streamable"})
		return
	}
	req, err := http.NewRequestWithContext(c.Request.Context(), http.MethodGet, raw, nil)
	if err != nil {
		c.JSON(http.StatusBadGateway, gin.H{"error": "stream failed"})
		return
	}
	if rng := c.GetHeader("Range"); rng != "" {
		req.Header.Set("Range", rng)
	}
	resp, err := h.client.Do(req)
	if err != nil || resp.StatusCode >= 400 {
		c.JSON(http.StatusBadGateway, gin.H{"error": "stream failed"})
		return
	}
	defer resp.Body.Close()

	// correct upstream content-type lies — browsers refuse octet-stream video
	ct := resp.Header.Get("Content-Type")
	if ct == "" || ct == "binary/octet-stream" {
		switch {
		case strings.HasSuffix(strings.ToLower(parsed.Path), ".mp4"):
			ct = "video/mp4"
		case strings.HasSuffix(strings.ToLower(parsed.Path), ".webm"):
			ct = "video/webm"
		default:
			ct = "application/octet-stream"
		}
	}
	for _, h := range []string{"Content-Range", "Accept-Ranges", "Content-Length"} {
		if v := resp.Header.Get(h); v != "" {
			c.Header(h, v)
		}
	}
	c.Header("Content-Type", ct)
	c.Header("Cache-Control", "private, max-age=86400")
	c.Status(resp.StatusCode)
	_, _ = io.Copy(c.Writer, resp.Body)
}
