package service

import (
	"context"
	"errors"
	"fmt"
	"strings"

	"glybette.com/backend/internal/domain"
	"glybette.com/backend/internal/repository"
)

var ErrInvalidBrandKit = errors.New("invalid brand kit")

// BrandKitService keeps one brand kit per user. Validation is deliberately
// light — the kit is a preference bag, not a security boundary — but colors
// are shape-checked because they end up in design payloads.
type BrandKitService struct {
	repo repository.BrandKitRepository
}

func NewBrandKitService(repo repository.BrandKitRepository) *BrandKitService {
	return &BrandKitService{repo: repo}
}

func validColor(c string) bool {
	if len(c) != 7 || c[0] != '#' {
		return false
	}
	for _, r := range c[1:] {
		if !(r >= '0' && r <= '9' || r >= 'a' && r <= 'f' || r >= 'A' && r <= 'F') {
			return false
		}
	}
	return true
}

func validate(kit *domain.BrandKit) error {
	if len(kit.Colors) > 24 {
		return fmt.Errorf("%w: too many colors", ErrInvalidBrandKit)
	}
	for _, c := range kit.Colors {
		if !validColor(c) {
			return fmt.Errorf("%w: bad color %q", ErrInvalidBrandKit, c)
		}
	}
	if len(kit.DisplayFont) > 80 || len(kit.BodyFont) > 80 {
		return fmt.Errorf("%w: font name too long", ErrInvalidBrandKit)
	}
	if len(kit.LogoUploadIDs) > 12 {
		return fmt.Errorf("%w: too many logos", ErrInvalidBrandKit)
	}
	return nil
}

func (s *BrandKitService) Get(ctx context.Context, userID string) (*domain.BrandKit, error) {
	kit, err := s.repo.BrandKitByUser(ctx, userID)
	if errors.Is(err, repository.ErrNotFound) {
		// no kit yet — an empty one, not an error
		return &domain.BrandKit{UserID: userID, Colors: []string{}, LogoUploadIDs: []string{}}, nil
	}
	return kit, err
}

func (s *BrandKitService) Put(ctx context.Context, kit *domain.BrandKit) error {
	kit.DisplayFont = strings.TrimSpace(kit.DisplayFont)
	kit.BodyFont = strings.TrimSpace(kit.BodyFont)
	if err := validate(kit); err != nil {
		return err
	}
	return s.repo.UpsertBrandKit(ctx, kit)
}

