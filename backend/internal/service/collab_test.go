package service

import (
	"context"
	"path/filepath"
	"testing"

	"glybette.com/backend/internal/domain"
	"glybette.com/backend/internal/repository/sqlite"
)

// Collab needs the real sqlite store — the in-memory fakes only cover
// documents, and the cross-table queries are exactly what we must verify.
func newTestStore(t *testing.T) *sqlite.Store {
	t.Helper()
	store, err := sqlite.Open(filepath.Join(t.TempDir(), "test.db"))
	if err != nil {
		t.Fatalf("open: %v", err)
	}
	t.Cleanup(func() { store.Close() })
	return store
}

func seedDoc(t *testing.T, svc *DocumentService, ownerID string) *domain.Document {
	t.Helper()
	d, err := svc.Create(context.Background(), ownerID, "Deck", "presentation", 1920, 1080, `{"pages":[]}`)
	if err != nil {
		t.Fatalf("create: %v", err)
	}
	return d
}

func TestCollabAccessFlow(t *testing.T) {
	store := newTestStore(t)
	docs := NewDocumentService(store)
	collabs := NewCollabService(store, store, store, nil, "http://test")
	docs.AccessOf = func(ctx context.Context, docID, userID string) string {
		access, err := collabs.Access(ctx, docID, userID)
		if err != nil || access == "owner" {
			return ""
		}
		return access
	}
	ctx := context.Background()

	owner := &domain.User{ID: "u-owner", Email: "owner@test.dev", Name: "Owner"}
	if _, err := store.Upsert(ctx, owner); err != nil {
		t.Fatalf("seed owner: %v", err)
	}
	guest := &domain.User{ID: "u-guest", Email: "guest@test.dev", Name: "Guest"}
	if _, err := store.Upsert(ctx, guest); err != nil {
		t.Fatalf("seed guest: %v", err)
	}
	doc := seedDoc(t, docs, owner.ID)

	// before invite: guest cannot read
	if _, err := docs.Get(ctx, guest.ID, doc.ID); err != ErrDocumentNotFound {
		t.Fatalf("guest read before invite should fail, got %v", err)
	}

	// invite guest as editor by email — auto-collaborator since registered
	if _, err := collabs.CreateInvite(ctx, doc.ID, owner.ID, domain.RoleEditor, guest.Email); err != nil {
		t.Fatalf("invite: %v", err)
	}
	if access, err := collabs.Access(ctx, doc.ID, guest.ID); err != nil || (access != "owner" && access != domain.RoleEditor) {
		t.Fatalf("guest should be able to write as editor, got access=%q err=%v", access, err)
	}
	if _, err := docs.Get(ctx, guest.ID, doc.ID); err != nil {
		t.Fatalf("editor should read: %v", err)
	}
	if _, err := docs.Update(ctx, guest.ID, doc.ID, doc.Title, doc.Data); err != nil {
		t.Fatalf("editor should write: %v", err)
	}

	// invite link token — accept flow
	link, err := collabs.CreateInvite(ctx, doc.ID, owner.ID, domain.RoleViewer, "")
	if err != nil {
		t.Fatalf("link invite: %v", err)
	}
	other := &domain.User{ID: "u-other", Email: "other@test.dev"}
	if _, err := store.Upsert(ctx, other); err != nil {
		t.Fatalf("seed other: %v", err)
	}
	if _, role, err := collabs.AcceptInvite(ctx, link.Token, other.ID); err != nil || role != domain.RoleViewer {
		t.Fatalf("accept: %v role=%s", err, role)
	}
	if access, _ := collabs.Access(ctx, doc.ID, other.ID); access == "owner" || access == domain.RoleEditor {
		t.Fatalf("viewer must not write, got access=%q", access)
	}
	if access, err := collabs.Access(ctx, doc.ID, other.ID); err != nil || access == "" {
		t.Fatalf("viewer should read, got access=%q err=%v", access, err)
	}
	if _, err := docs.Update(ctx, other.ID, doc.ID, doc.Title, doc.Data); err != ErrDocumentNotFound {
		t.Fatalf("viewer write must fail, got %v", err)
	}

	// non-owner cannot invite
	if _, err := collabs.CreateInvite(ctx, doc.ID, guest.ID, domain.RoleViewer, ""); err != ErrCollabForbidden {
		t.Fatalf("non-owner invite must fail, got %v", err)
	}
	// shared-with-me lists for both collaborators
	shared, err := collabs.SharedWithMe(ctx, guest.ID)
	if err != nil || len(shared) != 1 {
		t.Fatalf("shared list: %v len=%d", err, len(shared))
	}
}

func TestCollabOwnerNeverLosesAccess(t *testing.T) {
	store := newTestStore(t)
	collabs := NewCollabService(store, store, store, nil, "http://test")
	ctx := context.Background()
	owner := &domain.User{ID: "u-o2", Email: "o@test.dev"}
	if _, err := store.Upsert(ctx, owner); err != nil {
		t.Fatalf("seed: %v", err)
	}
	docs := NewDocumentService(store)
	doc := seedDoc(t, docs, owner.ID)
	if access, _ := collabs.Access(ctx, doc.ID, owner.ID); access != "owner" {
		t.Fatalf("owner access = %s", access)
	}
}
