package assets

import (
	"context"
	"encoding/json"
	"fmt"
	"io"
	"net/http"
	"os"
	"path/filepath"
	"sort"
	"strings"
	"sync"
	"time"
)

// IconSetStore serves icon vectors without touching the rate-limited public
// API: the underlying data is MIT/Apache-licensed open data published as npm
// packages, and jsDelivr (a CDN, no rate limit) mirrors them. Each set is
// downloaded once ever, cached on disk permanently — icons are immutable, so
// there is no ttl — and SVGs are generated locally from the vector bodies.
type IconSetStore struct {
	dir    string
	client *http.Client
	mu     sync.Mutex
	sets   map[string]*iconSet // prefix -> parsed set (memory cache)
	// negative cache: prefixes that don't exist, so typos don't hammer jsdelivr
	missing map[string]bool
	// singleflight — concurrent first-time requests share one download
	inflight map[string]chan struct{}
}

type iconSet struct {
	Width   int
	Height  int
	Icons   map[string]iconBody
	Aliases map[string]string // alias name -> parent name
}

type iconBody struct {
	Body   string `json:"body"`
	Width  int    `json:"width"`
	Height int    `json:"height"`
}

type iconSetJSON struct {
	Width   int                        `json:"width"`
	Height  int                        `json:"height"`
	Icons   map[string]iconBody        `json:"icons"`
	Aliases map[string]json.RawMessage `json:"aliases"`
}

func NewIconSetStore(dir string) (*IconSetStore, error) {
	if err := os.MkdirAll(dir, 0o750); err != nil {
		return nil, err
	}
	return &IconSetStore{
		dir:      dir,
		client:   &http.Client{Timeout: 20 * time.Second},
		sets:     map[string]*iconSet{},
		missing:  map[string]bool{},
		inflight: map[string]chan struct{}{},
	}, nil
}

// load returns the parsed set for a prefix, downloading it once if needed.
// Concurrent first-time callers singleflight — one download, shared result.
func (s *IconSetStore) load(ctx context.Context, prefix string) (*iconSet, error) {
	for {
		s.mu.Lock()
		if set, ok := s.sets[prefix]; ok {
			s.mu.Unlock()
			return set, nil
		}
		if s.missing[prefix] {
			s.mu.Unlock()
			return nil, fmt.Errorf("unknown icon set")
		}
		if wait, ok := s.inflight[prefix]; ok {
			s.mu.Unlock()
			select {
			case <-wait:
				continue // downloader finished — re-read the cache
			case <-ctx.Done():
				return nil, ctx.Err()
			}
		}
		done := make(chan struct{})
		s.inflight[prefix] = done
		s.mu.Unlock()
		set, err := s.fetchAndParse(ctx, prefix)
		s.mu.Lock()
		delete(s.inflight, prefix)
		close(done)
		s.mu.Unlock()
		return set, err
	}
}

func (s *IconSetStore) fetchAndParse(ctx context.Context, prefix string) (*iconSet, error) {
	return s.fetchAndParseOnce(ctx, prefix, true)
}

func (s *IconSetStore) fetchAndParseOnce(ctx context.Context, prefix string, retry bool) (*iconSet, error) {
	path := filepath.Join(s.dir, prefix+".json")
	raw, err := os.ReadFile(path)
	if err != nil {
		// not on disk — download once from the npm cdn mirror
		url := fmt.Sprintf("https://cdn.jsdelivr.net/npm/@iconify-json/%s@1/icons.json", prefix)
		req, err := http.NewRequestWithContext(ctx, http.MethodGet, url, nil)
		if err != nil {
			return nil, err
		}
		resp, err := s.client.Do(req)
		if err != nil {
			return nil, err
		}
		body, err := io.ReadAll(io.LimitReader(resp.Body, 160<<20))
		resp.Body.Close()
		if resp.StatusCode == http.StatusNotFound {
			// genuine 404 — the set does not exist, negative-cache it.
			// timeouts and 5xx are transient: they must never poison the
			// cache, or one bad network moment kills a set for the process
			s.mu.Lock()
			s.missing[prefix] = true
			s.mu.Unlock()
			return nil, fmt.Errorf("icon set unavailable")
		}
		if err != nil || resp.StatusCode != http.StatusOK {
			return nil, fmt.Errorf("icon set download failed")
		}
		raw = body
		// atomic write — a crash mid-write never leaves a corrupt set behind
		tmp := path + ".tmp"
		if os.WriteFile(tmp, raw, 0o640) == nil {
			_ = os.Rename(tmp, path)
		}
	}

	var decoded iconSetJSON
	if err := json.Unmarshal(raw, &decoded); err != nil {
		// corrupt disk artifact — remove it and re-download inline: deleting
		// without retrying would strand the set until the next process restart
		_ = os.Remove(path)
		if retry {
			return s.fetchAndParseOnce(ctx, prefix, false)
		}
		return nil, fmt.Errorf("icon set cache corrupt, redownload failed")
	}
	set := &iconSet{
		Width:   decoded.Width,
		Height:  decoded.Height,
		Icons:   decoded.Icons,
		Aliases: map[string]string{},
	}
	if set.Width == 0 {
		set.Width = 24
	}
	if set.Height == 0 {
		set.Height = 24
	}
	for alias, rawMsg := range decoded.Aliases {
		var a struct {
			Parent string `json:"parent"`
		}
		if json.Unmarshal(rawMsg, &a) == nil && a.Parent != "" {
			set.Aliases[alias] = a.Parent
		}
	}
	s.mu.Lock()
	s.sets[prefix] = set
	s.mu.Unlock()
	return set, nil
}

// SVG renders one icon as standalone vector markup. fill=currentColor is the
// iconify convention, so the canvas recolors it exactly like bundled icons.
func (s *IconSetStore) SVG(ctx context.Context, prefix, name string) ([]byte, error) {
	if strings.ContainsAny(prefix+name, "/\\") || prefix == "" || name == "" {
		return nil, fmt.Errorf("invalid icon identifier")
	}
	set, err := s.load(ctx, prefix)
	if err != nil {
		return nil, err
	}
	iconName := name
	if parent, ok := set.Aliases[name]; ok {
		iconName = parent
	}
	icon, ok := set.Icons[iconName]
	if !ok {
		return nil, fmt.Errorf("icon not in set")
	}
	w, h := icon.Width, icon.Height
	if w == 0 {
		w = set.Width
	}
	if h == 0 {
		h = set.Height
	}
	svg := fmt.Sprintf(`<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 %d %d" width="%d" height="%d">%s</svg>`, w, h, w, h, icon.Body)
	return []byte(svg), nil
}

// BatchSVG renders many icons in one pass — set loads fan out in parallel,
// so a first-ever grid costs the slowest single set, not the sum of all.
func (s *IconSetStore) BatchSVG(ctx context.Context, fullNames []string) map[string]string {
	type result struct {
		full string
		svg  string
	}
	jobs := make(chan string, len(fullNames))
	results := make(chan result, len(fullNames))
	workers := 8
	var wg sync.WaitGroup
	for range workers {
		wg.Add(1)
		go func() {
			defer wg.Done()
			for full := range jobs {
				prefix, name, ok := strings.Cut(full, ":")
				if !ok {
					continue
				}
				if svg, err := s.SVG(ctx, prefix, name); err == nil {
					results <- result{full, string(svg)}
				}
			}
		}()
	}
	for _, full := range fullNames {
		jobs <- full
	}
	close(jobs)
	wg.Wait()
	close(results)
	out := map[string]string{}
	for r := range results {
		out[r.full] = r.svg
	}
	return out
}

// Search queries the in-memory corpus — every set ever loaded — with zero
// upstream calls, so it is instant, immune to rate limits, and paginates
// deterministically. Ranking: exact names first, then prefixes, then
// substring matches, round-robin interleaved across sets so one large
// family can't flood the grid and users see style variety immediately.
// querySynonyms bridges the vocabulary gap between ui naming (home,
// settings) and artwork naming (house, gear) — the colorful illustrated
// sets use everyday nouns, and without expansion the most vibrant results
// never surface for the words users actually type.
var querySynonyms = map[string][]string{
	"home": {"house"}, "house": {"home"},
	"settings": {"gear", "cog"}, "gear": {"settings", "cog"}, "cog": {"gear", "settings"},
	"user": {"person", "bust"}, "person": {"user"}, "people": {"family", "group"},
	"mail": {"envelope", "e-mail"}, "email": {"envelope", "e-mail"}, "envelope": {"mail"},
	"search": {"magnifying"}, "trash": {"wastebasket", "bin"}, "delete": {"cross", "wastebasket"},
	"edit": {"pencil", "pen"}, "write": {"pencil", "memo"},
	"love": {"heart"}, "like": {"thumbs", "heart"}, "heart": {"love"},
	"lock": {"padlock", "locked"}, "unlock": {"open"}, "padlock": {"lock"},
	"image": {"picture", "framed"}, "photo": {"camera", "picture"}, "picture": {"image", "framed"},
	"video": {"film", "movie"}, "film": {"movie", "video"}, "movie": {"film"},
	"phone": {"telephone", "mobile"}, "mobile": {"phone", "telephone"},
	"money": {"dollar", "banknote", "cash"}, "cash": {"banknote", "money"},
	"cart": {"shopping", "trolley"}, "shop": {"shopping", "store"}, "shopping": {"cart"},
	"gift": {"present"}, "fire": {"flame"}, "car": {"automobile"}, "automobile": {"car"},
	"plane": {"airplane", "flight"}, "airplane": {"plane"}, "flight": {"airplane"},
	"bulb": {"light", "idea"}, "idea": {"bulb", "light"}, "light": {"bulb"},
	"time": {"clock", "watch"}, "clock": {"time"}, "timer": {"stopwatch"},
	"chat": {"speech", "bubble", "message"}, "message": {"speech", "chat"}, "comment": {"speech"},
	"music": {"musical", "note"}, "sound": {"speaker", "volume"}, "volume": {"speaker"},
	"wifi": {"wireless"}, "security": {"shield", "lock"}, "shield": {"security"},
	"warning": {"caution", "alert"}, "alert": {"bell", "warning"}, "notification": {"bell"},
	"book": {"books", "open-book"}, "school": {"graduation"}, "work": {"briefcase"}, "job": {"briefcase"},
	"food": {"pizza", "fork"}, "drink": {"cup", "beverage"}, "coffee": {"hot-beverage"},
	"flower": {"blossom", "rose"}, "tree": {"evergreen", "palm"}, "cat": {"kitty"}, "dog": {"puppy"},
	"star": {"glowing"}, "sun": {"sunny"}, "moon": {"crescent"}, "cloud": {"cloudy"},
	"rain": {"umbrella", "rainy"}, "snow": {"snowflake", "snowman"},
}

func expandQuery(q string) []string {
	terms := []string{q}
	for key, values := range querySynonyms {
		if key == q {
			terms = append(terms, values...)
		}
	}
	return terms
}

func (s *IconSetStore) Search(query string, limit, offset int) ([]IconResult, int) {
	q := strings.ToLower(strings.TrimSpace(query))
	if q == "" || limit <= 0 {
		return nil, 0
	}
	terms := expandQuery(q)
	s.mu.Lock()
	corpus := make(map[string]*iconSet, len(s.sets))
	for prefix, set := range s.sets {
		corpus[prefix] = set
	}
	s.mu.Unlock()

	// deterministic set ordering — pagination slices must be stable:
	// popular families first, then alphabetical for anything else
	prefixes := make([]string, 0, len(corpus))
	for prefix := range corpus {
		prefixes = append(prefixes, prefix)
	}
	sort.Slice(prefixes, func(i, j int) bool {
		rankOf := func(prefix string) int {
			for k, p := range PopularSets {
				if p == prefix {
					return k
				}
			}
			return len(PopularSets)
		}
		if ri, rj := rankOf(prefixes[i]), rankOf(prefixes[j]); ri != rj {
			return ri < rj
		}
		return prefixes[i] < prefixes[j]
	})

	matchesAny := func(name string) bool {
		for _, t := range terms {
			if strings.Contains(name, t) {
				return true
			}
		}
		return false
	}
	// tiered ranking across the expanded terms: exact matches of the query
	// or a synonym always beat partial ones, so 'house' never loses to
	// 'derelict-house' just because it sorts later alphabetically
	rank := func(name string) int {
		best := 5
		for _, t := range terms {
			tier := 5
			switch {
			case name == t:
				tier = 1
			case strings.HasPrefix(name, t):
				tier = 2
			case strings.Contains(name, t):
				tier = 3
			}
			if t == q && tier < 5 {
				tier-- // the literal query outranks synonyms at every level
			}
			if tier < best {
				best = tier
			}
		}
		return best
	}

	type setMatches struct {
		prefix  string
		matches []string
	}
	var grouped []setMatches
	for _, prefix := range prefixes {
		set := corpus[prefix]
		var matches []string
		for name := range set.Icons {
			if matchesAny(name) {
				matches = append(matches, name)
			}
		}
		for alias := range set.Aliases {
			if matchesAny(alias) {
				matches = append(matches, alias)
			}
		}
		if len(matches) == 0 {
			continue
		}
		sort.Slice(matches, func(i, j int) bool {
			if ri, rj := rank(matches[i]), rank(matches[j]); ri != rj {
				return ri < rj
			}
			return matches[i] < matches[j]
		})
		grouped = append(grouped, setMatches{prefix, matches})
	}

	// round-robin interleave: one icon per set per round
	var all []IconResult
	for round := 0; ; round++ {
		any := false
		for _, g := range grouped {
			if round < len(g.matches) {
				full := g.prefix + ":" + g.matches[round]
				all = append(all, IconResult{Prefix: g.prefix, Name: g.matches[round], Full: full})
				any = true
			}
		}
		if !any {
			break
		}
	}

	total := len(all)
	if offset >= total {
		return nil, total
	}
	end := offset + limit
	if end > total {
		end = total
	}
	return all[offset:end], total
}

// PreWarm downloads the highest-traffic sets in the background at startup —
// the first user search then hits warm disk instead of cold CDN. Failure is
// silent: lazy loading covers anything missed.
func (s *IconSetStore) PreWarm(prefixes []string) {
	for _, prefix := range prefixes {
		go func(p string) {
			ctx, cancel := context.WithTimeout(context.Background(), 30*time.Second)
			defer cancel()
			_, _ = s.load(ctx, p)
		}(prefix)
	}
}

// PopularSets — ordering doubles as visual curation: the round-robin
// interleaver walks this list, so the colorful illustrated families lead
// and the monochrome ui sets fill in depth. noto/fluent-emoji-flat/openmoji/
// twemoji are full-color artwork; flat-color-icons and icon-park-twotone are
// color ui icons — together they keep the first rows of any query vibrant.
var PopularSets = []string{
	"noto", "flat-color-icons", "mdi", "fluent-emoji-flat", "icon-park-twotone",
	"twemoji", "lucide", "tabler", "openmoji", "material-symbols", "solar",
	"heroicons", "emojidex", "carbon", "fa6-solid", "ion", "feather", "bi",
	"clarity", "majesticons", "mingcute", "circum", "hugeicons", "fxemoji",
	"ph", "ic", "ri", "bx", "logos",
}
