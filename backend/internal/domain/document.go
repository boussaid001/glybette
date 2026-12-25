package domain

import "time"

// Document types — the canvas formats the editor can open. Presentations are
// the first-class format; the enum leaves room for the rest of the catalog.
const (
	DocumentTypePresentation = "presentation"
)

// Document is a saved design. Data holds the serialized editor payload
// (pages + elements) as opaque JSON — the backend stores and validates size
// but never interprets the scene graph, which is owned by the frontend's
// core/document model. Width/Height are the format's reference units (px).
type Document struct {
	ID        string
	OwnerID   string
	Title     string
	Type      string
	Width     int
	Height    int
	Data      string
	ShareToken string
	CreatedAt time.Time
	UpdatedAt time.Time
}
