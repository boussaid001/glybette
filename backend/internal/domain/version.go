package domain

import "time"

// DocumentVersion is a point-in-time snapshot of a document payload.
// Snapshots are non-destructive: restoring one writes a new current state,
// never rewrites history.
type DocumentVersion struct {
	ID         string
	DocumentID string
	Data       string
	Label      string
	CreatedAt  time.Time
}

// Comment is a pin-drop discussion thread entry on a document page.
// Element anchoring is optional — page-level pins carry x/y in page units.
type Comment struct {
	ID         string
	DocumentID string
	PageID     string
	AuthorID   string
	AuthorName string
	Body       string
	X          float64
	Y          float64
	Resolved   bool
	CreatedAt  time.Time
}
