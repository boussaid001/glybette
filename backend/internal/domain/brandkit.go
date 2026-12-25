package domain

import "time"

// BrandKit is a user's saved brand identity — palette, font pairing and
// logo upload references. One kit per user; the payload is small and
// structured so it serializes as plain columns rather than opaque JSON.
type BrandKit struct {
	UserID        string
	Colors        []string
	DisplayFont   string
	BodyFont      string
	LogoUploadIDs []string
	UpdatedAt     time.Time
}
