package service

import (
	"bytes"
	"errors"
	"context"
	"os"
	"path/filepath"
	"testing"

	"glybette.com/backend/internal/domain"
	"glybette.com/backend/internal/repository"
)

type memUploads struct{ byID map[string]*domain.Upload }

func newMemUploads() *memUploads { return &memUploads{byID: map[string]*domain.Upload{}} }

func (m *memUploads) CreateUpload(_ context.Context, u *domain.Upload) error {
	m.byID[u.ID] = u
	return nil
}
func (m *memUploads) UploadByID(_ context.Context, id string) (*domain.Upload, error) {
	u, ok := m.byID[id]
	if !ok {
		return nil, repository.ErrNotFound
	}
	return u, nil
}
func (m *memUploads) UploadsByOwner(_ context.Context, ownerID string, _ int) ([]domain.Upload, error) {
	out := make([]domain.Upload, 0)
	for _, u := range m.byID {
		if u.OwnerID == ownerID {
			out = append(out, *u)
		}
	}
	return out, nil
}
func (m *memUploads) DeleteUpload(_ context.Context, id string) error {
	if _, ok := m.byID[id]; !ok {
		return repository.ErrNotFound
	}
	delete(m.byID, id)
	return nil
}

// minimal multipart.File over bytes
type memFile struct{ *bytes.Reader }

func (f memFile) Close() error { return nil }

var pngMagic = append([]byte("\x89PNG\r\n\x1a\n"), make([]byte, 64)...)

func TestUploadLifecycle(t *testing.T) {
	dir := t.TempDir()
	svc, err := NewUploadService(newMemUploads(), dir)
	if err != nil {
		t.Fatalf("service: %v", err)
	}
	ctx := context.Background()

	u, err := svc.Store(ctx, "user-1", "photo.png", memFile{bytes.NewReader(pngMagic)})
	if err != nil {
		t.Fatalf("store: %v", err)
	}
	if u.Mime != "image/png" {
		t.Fatalf("sniffed mime %q, want png", u.Mime)
	}
	if _, err := os.Stat(filepath.Join(dir, u.ID)); err != nil {
		t.Fatalf("bytes missing on disk: %v", err)
	}

	// resolve + ownership-gated delete
	if _, path, err := svc.Resolve(ctx, u.ID); err != nil || path == "" {
		t.Fatalf("resolve: %v", err)
	}
	if err := svc.Delete(ctx, "intruder", u.ID); err == nil {
		t.Fatal("non-owner delete must fail")
	}
	if err := svc.Delete(ctx, "user-1", u.ID); err != nil {
		t.Fatalf("delete: %v", err)
	}
	if _, err := os.Stat(filepath.Join(dir, u.ID)); !os.IsNotExist(err) {
		t.Fatal("bytes should be removed with the row")
	}
}

func TestUploadRejectsBadTypes(t *testing.T) {
	dir := t.TempDir()
	svc, _ := NewUploadService(newMemUploads(), dir)
	ctx := context.Background()

	// a renamed executable must not pass as an image
	if _, err := svc.Store(ctx, "u", "evil.png", memFile{bytes.NewReader([]byte("MZ\x90\x00 not an image"))}); !errors.Is(err, ErrUploadType) {
		t.Fatalf("expected type rejection, got %v", err)
	}
	// path traversal in the id must not resolve
	if _, _, err := svc.Resolve(ctx, "../secret"); err == nil {
		t.Fatal("traversal id must not resolve")
	}
}
