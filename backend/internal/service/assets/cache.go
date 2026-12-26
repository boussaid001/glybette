package assets

import (
	"crypto/sha256"
	"encoding/hex"
	"encoding/json"
	"os"
	"path/filepath"
	"strings"
	"sync"
	"time"
)

// Cache is the 24h memoization layer Pixabay's API terms require — memory
// for speed, disk so restarts don't cold-start the quota burn. Keys are
// normalized query hashes: "cat", " cat " and "CAT" share one entry.
type Cache struct {
	mu  sync.RWMutex
	dir string
	ttl time.Duration
	mem map[string]cachedEntry
}

type cachedEntry struct {
	Data      []byte `json:"data"`
	FetchedAt int64  `json:"fetchedAt"`
}

func NewCache(dir string) (*Cache, error) {
	if err := os.MkdirAll(dir, 0o750); err != nil {
		return nil, err
	}
	return &Cache{
		dir: dir,
		ttl: 24 * time.Hour,
		mem: map[string]cachedEntry{},
	}, nil
}

func normalizeKey(parts ...string) string {
	joined := strings.Join(parts, "|")
	joined = strings.ToLower(strings.TrimSpace(joined))
	sum := sha256.Sum256([]byte(joined))
	return hex.EncodeToString(sum[:16])
}

// Get returns cached bytes younger than the ttl.
func (c *Cache) Get(parts ...string) ([]byte, bool) {
	key := normalizeKey(parts...)
	c.mu.RLock()
	entry, ok := c.mem[key]
	c.mu.RUnlock()
	if ok && time.Since(time.Unix(entry.FetchedAt, 0)) < c.ttl {
		return entry.Data, true
	}
	raw, err := os.ReadFile(filepath.Join(c.dir, key+".json"))
	if err != nil {
		return nil, false
	}
	var disk cachedEntry
	if err := json.Unmarshal(raw, &disk); err != nil {
		return nil, false
	}
	if time.Since(time.Unix(disk.FetchedAt, 0)) >= c.ttl {
		return nil, false
	}
	c.mu.Lock()
	c.mem[key] = disk
	c.mu.Unlock()
	return disk.Data, true
}

// Set memoizes bytes in memory and on disk. Disk writes are best-effort —
// a failed write degrades to memory-only caching rather than failing search.
func (c *Cache) Set(data []byte, parts ...string) {
	key := normalizeKey(parts...)
	entry := cachedEntry{Data: data, FetchedAt: time.Now().Unix()}
	c.mu.Lock()
	c.mem[key] = entry
	c.mu.Unlock()
	raw, err := json.Marshal(entry)
	if err != nil {
		return
	}
	_ = os.WriteFile(filepath.Join(c.dir, key+".json"), raw, 0o640)
}
