package service

import (
	"context"
	"errors"
	"time"

	"glybette.com/backend/internal/domain"
	"glybette.com/backend/internal/repository"
)

// VersionService snapshots document payloads. Automatic snapshots are
// rate-limited so rapid autosave doesn't flood history; manual milestones
// always land. History is append-only — restoring never rewrites it.
type VersionService struct {
	repo repository.VersionRepository
	docs repository.DocumentRepository
	// AccessOf extends read access to collaborators; restore stays owner-only.
	AccessOf func(ctx context.Context, docID, userID string) string
}

func NewVersionService(repo repository.VersionRepository, docs repository.DocumentRepository) *VersionService {
	return &VersionService{repo: repo, docs: docs}
}

const (
	autoSnapshotMinGap = 2 * time.Minute
	versionsKept       = 40
)

// SnapshotIfDue writes a snapshot when the newest one is older than the gap.
// Called on the document save path — cheap, one read + occasional write.
func (s *VersionService) SnapshotIfDue(ctx context.Context, documentID, data string) error {
	latest, err := s.repo.LatestVersionTime(ctx, documentID)
	if err != nil {
		return err
	}
	if latest != "" {
		t, err := time.Parse("2006-01-02T15:04:05.999999999Z07:00", latest)
		if err == nil && time.Since(t) < autoSnapshotMinGap {
			return nil
		}
	}
	v := &domain.DocumentVersion{ID: newID(), DocumentID: documentID, Data: data}
	if err := s.repo.CreateVersion(ctx, v); err != nil {
		return err
	}
	return s.repo.PruneVersions(ctx, documentID, versionsKept)
}

// Milestone writes a labeled snapshot unconditionally.
func (s *VersionService) Milestone(ctx context.Context, documentID, data, label string) error {
	v := &domain.DocumentVersion{ID: newID(), DocumentID: documentID, Data: data, Label: label}
	if err := s.repo.CreateVersion(ctx, v); err != nil {
		return err
	}
	return s.repo.PruneVersions(ctx, documentID, versionsKept)
}

var ErrVersionForbidden = errors.New("version does not belong to your documents")

func (s *VersionService) List(ctx context.Context, ownerID, documentID string) ([]domain.DocumentVersion, error) {
	doc, err := s.docs.DocumentByID(ctx, documentID)
	if err != nil {
		return nil, err
	}
	if doc.OwnerID != ownerID && (s.AccessOf == nil || s.AccessOf(ctx, documentID, ownerID) == "") {
		return nil, ErrVersionForbidden
	}
	return s.repo.VersionsByDocument(ctx, documentID, 40)
}

// VersionForRestore returns the snapshot payload after ownership checks.
func (s *VersionService) VersionForRestore(ctx context.Context, ownerID, versionID string) (*domain.DocumentVersion, error) {
	v, err := s.repo.VersionByID(ctx, versionID)
	if err != nil {
		return nil, err
	}
	doc, err := s.docs.DocumentByID(ctx, v.DocumentID)
	if err != nil {
		return nil, err
	}
	if doc.OwnerID != ownerID {
		return nil, ErrVersionForbidden
	}
	return v, nil
}
