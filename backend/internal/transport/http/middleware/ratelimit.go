package middleware

import (
	"net/http"
	"sync"
	"time"

	"github.com/gin-gonic/gin"
	"golang.org/x/time/rate"
)

// RateLimit applies a per-client-IP token bucket (per minute) to auth
// endpoints. Expired visitors are swept lazily every minute.
func RateLimit(perMin int) gin.HandlerFunc {
	if perMin <= 0 {
		perMin = 10
	}
	var mu sync.Mutex
	type visitor struct {
		limiter  *rate.Limiter
		lastSeen time.Time
	}
	visitors := map[string]*visitor{}

	go func() {
		for range time.Tick(time.Minute) {
			mu.Lock()
			for ip, v := range visitors {
				if time.Since(v.lastSeen) > 3*time.Minute {
					delete(visitors, ip)
				}
			}
			mu.Unlock()
		}
	}()

	return func(c *gin.Context) {
		ip := c.ClientIP()
		mu.Lock()
		v, ok := visitors[ip]
		if !ok {
			v = &visitor{limiter: rate.NewLimiter(rate.Every(time.Minute/time.Duration(perMin)), perMin)}
			visitors[ip] = v
		}
		v.lastSeen = time.Now()
		allowed := v.limiter.Allow()
		mu.Unlock()

		if !allowed {
			c.Header("Retry-After", "60")
			c.AbortWithStatusJSON(http.StatusTooManyRequests,
				gin.H{"error": "too many requests, slow down"})
			return
		}
		c.Next()
	}
}
