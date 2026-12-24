// Package oauth implements the Strategy pattern for OAuth2 providers:
// Google and GitHub share one flow, differ only by endpoints and profile shape.
package oauth

import (
	"context"
	"crypto/rand"
	"encoding/hex"
	"fmt"
	"net/http"
	"net/url"
	"time"
)

// httpClient bounds every outbound provider call — DefaultClient has no
// timeout, so a hung provider would otherwise hold a goroutine forever.
var httpClient = &http.Client{Timeout: 10 * time.Second}

// Profile is the normalized identity returned by any provider.
type Profile struct {
	ProviderID string
	Email      string
	Name       string
	AvatarURL  string
}

// Provider is the strategy each OAuth vendor implements.
type Provider interface {
	Name() string
	// AuthorizeURL builds the provider consent URL.
	AuthorizeURL(state, redirectURI string) string
	// Exchange trades the callback code for tokens, then fetches the profile.
	Exchange(ctx context.Context, code, redirectURI string) (*Profile, error)
}

// NewProvider is the factory choosing a strategy by name.
func NewProvider(name, clientID, clientSecret string) (Provider, error) {
	switch name {
	case "google":
		return &google{clientID: clientID, clientSecret: clientSecret}, nil
	case "github":
		return &github{clientID: clientID, clientSecret: clientSecret}, nil
	default:
		return nil, fmt.Errorf("unknown oauth provider %q", name)
	}
}

// Configured reports whether a provider has credentials and can serve traffic.
func Configured(name, clientID, clientSecret string) bool {
	p, err := NewProvider(name, clientID, clientSecret)
	return err == nil && p != nil && clientID != "" && clientSecret != ""
}

func NewState() (string, error) {
	b := make([]byte, 16)
	if _, err := rand.Read(b); err != nil {
		return "", err
	}
	return hex.EncodeToString(b), nil
}

func query(urlStr string, params url.Values) string {
	u, _ := url.Parse(urlStr)
	u.RawQuery = params.Encode()
	return u.String()
}
