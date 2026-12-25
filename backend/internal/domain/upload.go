package domain

import "time"

// Upload is a user-owned media file. The file bytes live on disk under the
// configured upload dir; the row is metadata. Serving is public-by-id —
// the random id is the capability, same model as share tokens, so decks
// shared publicly can embed their images.
type Upload struct {
	ID        string
	OwnerID   string
	Filename  string
	Mime      string
	Size      int64
	CreatedAt time.Time
}
