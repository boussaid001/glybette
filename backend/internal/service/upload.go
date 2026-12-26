package service

import (
	"context"
	"errors"
	"fmt"
	"io"
	"mime/multipart"
	"os"
	"path/filepath"
	"strings"

	"glybette.com/backend/internal/domain"
	"glybette.com/backend/internal/repository"
)

var (
	ErrUploadTooLarge = errors.New("file is too large — 10 MB maximum")
	ErrUploadType     = errors.New("unsupported file type — use JPEG, PNG, WebP, GIF or SVG")
	ErrUploadNotFound = errors.New("upload not found")
)

const maxUploadBytes = 10 << 20 // 10 MiB

// allowedMimes maps accepted content types to their file extension. SVG is
// sanitized at serve time via Content-Disposition — never rendered inline
// as HTML, so stored-XSS through markup is out of scope by construction.
var allowedMimes = map[string]string{
	"image/jpeg":    ".jpg",
	"image/png":     ".png",
	"image/webp":    ".webp",
	"image/gif":     ".gif",
	"image/svg+xml": ".svg",
	"video/mp4":     ".mp4",
	"video/webm":    ".webm",
}

// maxAssetBytes caps remotely-acquired media — videos legitimately exceed
// the interactive-upload ceiling, so acquisition gets its own bound.
const maxAssetBytes = 64 << 20 // 64 MiB

// UploadService owns media bytes on disk plus their metadata rows. The dir
// is flat — random names carry no user-controlled path segments.
type UploadService struct {
	uploads repository.UploadRepository
	dir     string
}

func NewUploadService(uploads repository.UploadRepository, dir string) (*UploadService, error) {
	if err := os.MkdirAll(dir, 0o750); err != nil {
		return nil, fmt.Errorf("upload dir: %w", err)
	}
	return &UploadService{uploads: uploads, dir: dir}, nil
}

// Store validates mime + size, writes bytes, records metadata.
func (s *UploadService) Store(ctx context.Context, ownerID, filename string, file multipart.File) (*domain.Upload, error) {
	head := make([]byte, 512)
	n, err := file.Read(head)
	if err != nil && err != io.EOF {
		return nil, err
	}
	mime := detectMime(head[:n], filename)
	ext, ok := allowedMimes[mime]
	if !ok {
		return nil, ErrUploadType
	}

	id := newID() + newID()
	path := filepath.Join(s.dir, id+ext)
	out, err := os.OpenFile(path, os.O_CREATE|os.O_EXCL|os.O_WRONLY, 0o640)
	if err != nil {
		return nil, err
	}
	defer out.Close()

	written, err := io.Copy(out, io.MultiReader(
		reader(head[:n]),
		io.LimitReader(file, maxUploadBytes+1),
	))
	if err != nil {
		os.Remove(path)
		return nil, err
	}
	if written > maxUploadBytes {
		os.Remove(path)
		return nil, ErrUploadTooLarge
	}

	u := &domain.Upload{
		ID:       id + ext,
		OwnerID:  ownerID,
		Filename: sanitizeFilename(filename),
		Mime:     mime,
		Size:     written,
	}
	if err := s.uploads.CreateUpload(ctx, u); err != nil {
		os.Remove(path)
		return nil, err
	}
	return u, nil
}

// StoreBytes persists already-downloaded bytes — the asset-acquisition path,
// where media arrives from an upstream catalog rather than a multipart form.
// Idempotent by caller convention; validation mirrors Store.
func (s *UploadService) StoreBytes(ctx context.Context, ownerID, filename string, data []byte) (*domain.Upload, error) {
	if len(data) == 0 {
		return nil, ErrUploadType
	}
	if len(data) > maxAssetBytes {
		return nil, ErrUploadTooLarge
	}
	head := data
	if len(head) > 512 {
		head = head[:512]
	}
	mime := detectMime(head, filename)
	ext, ok := allowedMimes[mime]
	if !ok {
		return nil, ErrUploadType
	}

	id := newID() + newID()
	path := filepath.Join(s.dir, id+ext)
	out, err := os.OpenFile(path, os.O_CREATE|os.O_EXCL|os.O_WRONLY, 0o640)
	if err != nil {
		return nil, err
	}
	defer out.Close()
	if _, err := out.Write(data); err != nil {
		os.Remove(path)
		return nil, err
	}

	u := &domain.Upload{
		ID:       id + ext,
		OwnerID:  ownerID,
		Filename: sanitizeFilename(filename),
		Mime:     mime,
		Size:     int64(len(data)),
	}
	if err := s.uploads.CreateUpload(ctx, u); err != nil {
		os.Remove(path)
		return nil, err
	}
	return u, nil
}

// List returns the owner's uploads, newest first.
func (s *UploadService) List(ctx context.Context, ownerID string) ([]domain.Upload, error) {
	return s.uploads.UploadsByOwner(ctx, ownerID, 200)
}

// Resolve returns metadata for serving — public by unguessable id.
func (s *UploadService) Resolve(ctx context.Context, id string) (*domain.Upload, string, error) {
	if strings.ContainsAny(id, "/\\") || len(id) < 10 || len(id) > 64 {
		return nil, "", ErrUploadNotFound
	}
	u, err := s.uploads.UploadByID(ctx, id)
	if err != nil {
		return nil, "", ErrUploadNotFound
	}
	return u, filepath.Join(s.dir, id), nil
}

// Delete removes an owned upload's row and bytes.
func (s *UploadService) Delete(ctx context.Context, ownerID, id string) error {
	u, err := s.uploads.UploadByID(ctx, id)
	if err != nil || u.OwnerID != ownerID {
		return ErrUploadNotFound
	}
	if err := s.uploads.DeleteUpload(ctx, id); err != nil {
		return err
	}
	os.Remove(filepath.Join(s.dir, id))
	return nil
}

// detectMime prefers the magic bytes over the browser-supplied name — a
// renamed executable must not become an image.
func detectMime(head []byte, filename string) string {
	if len(head) >= 8 && string(head[:8]) == "\x89PNG\r\n\x1a\n" {
		return "image/png"
	}
	if len(head) >= 3 && head[0] == 0xff && head[1] == 0xd8 && head[2] == 0xff {
		return "image/jpeg"
	}
	if len(head) >= 6 && (string(head[:6]) == "GIF87a" || string(head[:6]) == "GIF89a") {
		return "image/gif"
	}
	if len(head) >= 12 && string(head[4:8]) == "ftyp" {
		return "video/mp4"
	}
	if len(head) >= 4 && head[0] == 0x1a && head[1] == 0x45 && head[2] == 0xdf && head[3] == 0xa3 {
		return "video/webm"
	}
	if len(head) >= 12 && string(head[:4]) == "RIFF" && string(head[8:12]) == "WEBP" {
		return "image/webp"
	}
	lower := strings.ToLower(filename)
	if strings.HasSuffix(lower, ".svg") {
		trimmed := strings.TrimSpace(string(head))
		if strings.HasPrefix(trimmed, "<svg") || strings.HasPrefix(trimmed, "<?xml") {
			return "image/svg+xml"
		}
	}
	return ""
}

func sanitizeFilename(name string) string {
	name = filepath.Base(name)
	if len(name) > 120 {
		name = name[:120]
	}
	return name
}

type byteReader struct {
	b   []byte
	pos int
}

func reader(b []byte) io.Reader { return &byteReader{b: b} }

func (r *byteReader) Read(p []byte) (int, error) {
	if r.pos >= len(r.b) {
		return 0, io.EOF
	}
	n := copy(p, r.b[r.pos:])
	r.pos += n
	return n, nil
}
