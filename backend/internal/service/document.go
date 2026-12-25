package service

import (
	"context"
	"encoding/json"
	"errors"
	"strings"

	"glybette.com/backend/internal/domain"
	"glybette.com/backend/internal/repository"
)

var (
	ErrDocumentNotFound = errors.New("document not found")
	ErrDocumentTooBig   = errors.New("document is too large")
	ErrTitleTooLong     = errors.New("title is too long")
	ErrInvalidDocument  = errors.New("invalid document payload")
)

// Hard caps — generous for a slide deck, tight enough to keep rows small.
const (
	maxDocumentBytes = 2 << 20 // 2 MiB of scene JSON
	maxTitleLength   = 140
)

type DocumentService struct {
	docs repository.DocumentRepository
	// AccessOf, when set, resolves non-owner collaboration access:
	// "editor", "viewer", or "" for none. Owner is implicit full control.
	AccessOf func(ctx context.Context, docID, userID string) string
}

// readAccess reports whether userID may read the document at all.
func (s *DocumentService) readAccess(ctx context.Context, d *domain.Document, userID string) bool {
	if d.OwnerID == userID {
		return true
	}
	return s.AccessOf != nil && s.AccessOf(ctx, d.ID, userID) != ""
}

// writeAccess reports whether userID may mutate the document.
func (s *DocumentService) writeAccess(ctx context.Context, d *domain.Document, userID string) bool {
	if d.OwnerID == userID {
		return true
	}
	return s.AccessOf != nil && s.AccessOf(ctx, d.ID, userID) == "editor"
}

func NewDocumentService(docs repository.DocumentRepository) *DocumentService {
	return &DocumentService{docs: docs}
}

// Create validates and persists a fresh document for the owner.
func (s *DocumentService) Create(ctx context.Context, ownerID, title, docType string, width, height int, data string) (*domain.Document, error) {
	if err := validatePayload(title, data); err != nil {
		return nil, err
	}
	if docType == "" {
		docType = domain.DocumentTypePresentation
	}
	if width <= 0 || width > 10000 {
		width = 1920
	}
	if height <= 0 || height > 10000 {
		height = 1080
	}
	d := &domain.Document{
		ID:      newID(),
		OwnerID: ownerID,
		Title:   strings.TrimSpace(title),
		Type:    docType,
		Width:   width,
		Height:  height,
		Data:    data,
	}
	if d.Title == "" {
		d.Title = "Untitled presentation"
	}
	if err := s.docs.CreateDocument(ctx, d); err != nil {
		return nil, err
	}
	return d, nil
}

// Get returns a document the caller may read — owner or collaborator.
// Inaccessible ids are indistinguishable from missing ones.
func (s *DocumentService) Get(ctx context.Context, ownerID, id string) (*domain.Document, error) {
	d, err := s.docs.DocumentByID(ctx, id)
	if err != nil || !s.readAccess(ctx, d, ownerID) {
		return nil, ErrDocumentNotFound
	}
	return d, nil
}

// List returns the owner's documents, newest first.
func (s *DocumentService) List(ctx context.Context, ownerID string, limit, offset int) ([]domain.Document, error) {
	if limit <= 0 || limit > 100 {
		limit = 50
	}
	return s.docs.DocumentsByOwner(ctx, ownerID, limit, offset)
}

// Update overwrites title + payload for an owned document.
func (s *DocumentService) Update(ctx context.Context, ownerID, id, title, data string) (*domain.Document, error) {
	d, err := s.docs.DocumentByID(ctx, id)
	if err != nil || !s.writeAccess(ctx, d, ownerID) {
		return nil, ErrDocumentNotFound
	}
	if err := validatePayload(title, data); err != nil {
		return nil, err
	}
	if strings.TrimSpace(title) != "" {
		d.Title = strings.TrimSpace(title)
	}
	d.Data = data
	if err := s.docs.UpdateDocument(ctx, d); err != nil {
		return nil, err
	}
	return d, nil
}

// Delete removes an owned document.
func (s *DocumentService) Delete(ctx context.Context, ownerID, id string) error {
	if _, err := s.Get(ctx, ownerID, id); err != nil {
		return err
	}
	return s.docs.DeleteDocument(ctx, id)
}

func validatePayload(title, data string) error {
	if len(title) > maxTitleLength {
		return ErrTitleTooLong
	}
	if len(data) > maxDocumentBytes {
		return ErrDocumentTooBig
	}
	if !json.Valid([]byte(data)) {
		return ErrInvalidDocument
	}
	return nil
}

// Share generates (or reuses) a public view token for an owned document.
// Enabling twice keeps the existing link stable; disabling clears it.
func (s *DocumentService) Share(ctx context.Context, ownerID, id string, enable bool) (*domain.Document, error) {
	d, err := s.Get(ctx, ownerID, id)
	if err != nil {
		return nil, err
	}
	if enable && d.ShareToken == "" {
		d.ShareToken = newID() + newID() // 48 chars of randomness — unguessable
	}
	if !enable {
		d.ShareToken = ""
	}
	if err := s.docs.SetShareToken(ctx, id, d.ShareToken); err != nil {
		return nil, err
	}
	return d, nil
}

// Shared resolves a public view token to its document — no ownership check,
// the token itself is the capability.
func (s *DocumentService) Shared(ctx context.Context, token string) (*domain.Document, error) {
	if len(token) < 32 || len(token) > 64 {
		return nil, ErrDocumentNotFound
	}
	d, err := s.docs.DocumentByShareToken(ctx, token)
	if err != nil {
		return nil, ErrDocumentNotFound
	}
	return d, nil
}
