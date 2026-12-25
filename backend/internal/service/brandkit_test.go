package service

import (
	"context"
	"testing"

	"glybette.com/backend/internal/domain"
	"glybette.com/backend/internal/repository"
)

type fakeBrandRepo struct {
	kits map[string]*domain.BrandKit
}

func newFakeBrandRepo() *fakeBrandRepo { return &fakeBrandRepo{kits: map[string]*domain.BrandKit{}} }

func (f *fakeBrandRepo) BrandKitByUser(_ context.Context, userID string) (*domain.BrandKit, error) {
	kit, ok := f.kits[userID]
	if !ok {
		return nil, repository.ErrNotFound
	}
	return kit, nil
}

func (f *fakeBrandRepo) UpsertBrandKit(_ context.Context, kit *domain.BrandKit) error {
	f.kits[kit.UserID] = kit
	return nil
}

func TestGetReturnsEmptyKitForNewUser(t *testing.T) {
	svc := NewBrandKitService(newFakeBrandRepo())
	kit, err := svc.Get(context.Background(), "u1")
	if err != nil {
		t.Fatalf("get: %v", err)
	}
	if len(kit.Colors) != 0 {
		t.Fatalf("expected empty colors, got %v", kit.Colors)
	}
}

func TestPutRoundTrip(t *testing.T) {
	svc := NewBrandKitService(newFakeBrandRepo())
	in := &domain.BrandKit{
		UserID: "u1", Colors: []string{"#a3c400", "#17171c"},
		DisplayFont: "Space Grotesk", BodyFont: "Inter", LogoUploadIDs: []string{"up1"},
	}
	if err := svc.Put(context.Background(), in); err != nil {
		t.Fatalf("put: %v", err)
	}
	out, err := svc.Get(context.Background(), "u1")
	if err != nil {
		t.Fatalf("get: %v", err)
	}
	if len(out.Colors) != 2 || out.Colors[0] != "#a3c400" {
		t.Fatalf("colors lost: %v", out.Colors)
	}
	if out.DisplayFont != "Space Grotesk" {
		t.Fatalf("font lost: %q", out.DisplayFont)
	}
}

func TestPutRejectsBadColors(t *testing.T) {
	svc := NewBrandKitService(newFakeBrandRepo())
	in := &domain.BrandKit{UserID: "u1", Colors: []string{"red"}}
	if err := svc.Put(context.Background(), in); err == nil {
		t.Fatal("expected invalid color rejection")
	}
}
