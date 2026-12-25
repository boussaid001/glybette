package service

import (
	"context"
	"strings"
	"testing"

	"glybette.com/backend/internal/domain"
	"glybette.com/backend/internal/repository"
)

type memDocs struct{ byID map[string]*domain.Document }

func newMemDocs() *memDocs { return &memDocs{byID: map[string]*domain.Document{}} }

func (m *memDocs) CreateDocument(_ context.Context, d *domain.Document) error {
	m.byID[d.ID] = d
	return nil
}
func (m *memDocs) DocumentByID(_ context.Context, id string) (*domain.Document, error) {
	d, ok := m.byID[id]
	if !ok {
		return nil, repository.ErrNotFound
	}
	return d, nil
}
func (m *memDocs) DocumentsByOwner(_ context.Context, ownerID string, _, _ int) ([]domain.Document, error) {
	out := make([]domain.Document, 0)
	for _, d := range m.byID {
		if d.OwnerID == ownerID {
			out = append(out, *d)
		}
	}
	return out, nil
}
func (m *memDocs) UpdateDocument(_ context.Context, d *domain.Document) error {
	if _, ok := m.byID[d.ID]; !ok {
		return repository.ErrNotFound
	}
	m.byID[d.ID] = d
	return nil
}
func (m *memDocs) DeleteDocument(_ context.Context, id string) error {
	if _, ok := m.byID[id]; !ok {
		return repository.ErrNotFound
	}
	delete(m.byID, id)
	return nil
}

func TestDocumentLifecycle(t *testing.T) {
	svc := NewDocumentService(newMemDocs())
	ctx := context.Background()

	d, err := svc.Create(ctx, "user-1", "Demo deck", "presentation", 1920, 1080, `{"pages":[]}`)
	if err != nil {
		t.Fatalf("create: %v", err)
	}
	if d.ID == "" {
		t.Fatal("expected generated id")
	}

	got, err := svc.Get(ctx, "user-1", d.ID)
	if err != nil {
		t.Fatalf("get own: %v", err)
	}
	if got.Title != "Demo deck" {
		t.Fatalf("unexpected title %q", got.Title)
	}

	// another owner must not see it
	if _, err := svc.Get(ctx, "user-2", d.ID); err != ErrDocumentNotFound {
		t.Fatalf("expected not-found for foreign owner, got %v", err)
	}

	updated, err := svc.Update(ctx, "user-1", d.ID, "Renamed", `{"pages":[{"id":"p1"}]}`)
	if err != nil {
		t.Fatalf("update: %v", err)
	}
	if updated.Title != "Renamed" {
		t.Fatalf("title not updated: %q", updated.Title)
	}

	list, err := svc.List(ctx, "user-1", 50, 0)
	if err != nil || len(list) != 1 {
		t.Fatalf("list: %v len=%d", err, len(list))
	}

	if err := svc.Delete(ctx, "user-1", d.ID); err != nil {
		t.Fatalf("delete: %v", err)
	}
	if _, err := svc.Get(ctx, "user-1", d.ID); err != ErrDocumentNotFound {
		t.Fatalf("expected gone after delete")
	}
}

func TestDocumentValidation(t *testing.T) {
	svc := NewDocumentService(newMemDocs())
	ctx := context.Background()

	if _, err := svc.Create(ctx, "u", "x", "presentation", 1920, 1080, "not-json"); err != ErrInvalidDocument {
		t.Fatalf("expected invalid document, got %v", err)
	}
	if _, err := svc.Create(ctx, "u", strings.Repeat("t", 200), "presentation", 1920, 1080, "{}"); err != ErrTitleTooLong {
		t.Fatalf("expected title too long, got %v", err)
	}
	if _, err := svc.Create(ctx, "u", "ok", "presentation", 1920, 1080, strings.Repeat(" ", 2<<20+1)); err != ErrDocumentTooBig {
		t.Fatalf("expected too big, got %v", err)
	}
}

func TestDocumentDefaults(t *testing.T) {
	svc := NewDocumentService(newMemDocs())
	d, err := svc.Create(context.Background(), "u", "", "", 0, 0, "{}")
	if err != nil {
		t.Fatalf("create: %v", err)
	}
	if d.Title != "Untitled presentation" {
		t.Fatalf("unexpected default title %q", d.Title)
	}
	if d.Type != domain.DocumentTypePresentation {
		t.Fatalf("unexpected type %q", d.Type)
	}
	if d.Width != 1920 || d.Height != 1080 {
		t.Fatalf("unexpected dims %dx%d", d.Width, d.Height)
	}
}

func TestForeignOwnerCannotUpdateOrDelete(t *testing.T) {
	svc := NewDocumentService(newMemDocs())
	ctx := context.Background()
	d, _ := svc.Create(ctx, "user-1", "Mine", "presentation", 1920, 1080, "{}")

	if _, err := svc.Update(ctx, "user-2", d.ID, "Hacked", "{}"); err != ErrDocumentNotFound {
		t.Fatalf("expected not-found on foreign update, got %v", err)
	}
	if err := svc.Delete(ctx, "user-2", d.ID); err != ErrDocumentNotFound {
		t.Fatalf("expected not-found on foreign delete, got %v", err)
	}
}
