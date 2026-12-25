package repository

import (
	"context"
	"errors"

	"glybette.com/backend/internal/domain"
)

// ErrNotFound is returned when a record does not exist.
var ErrNotFound = errors.New("not found")

// UserRepository is the persistence port for identities.
type UserRepository interface {
	ByEmail(ctx context.Context, email string) (*domain.User, error)
	ByID(ctx context.Context, id string) (*domain.User, error)
	Upsert(ctx context.Context, user *domain.User) (*domain.User, error)
	List(ctx context.Context, limit, offset int) ([]domain.User, error)
	Count(ctx context.Context) (int64, error)
}

// RefreshRepository is the persistence port for refresh tokens.
type RefreshRepository interface {
	SaveToken(ctx context.Context, t *domain.RefreshToken) error
	ValidByHash(ctx context.Context, tokenHash string) (*domain.RefreshToken, error)
	Revoke(ctx context.Context, id string) error
	DeleteExpiredTokens(ctx context.Context) (int64, error)
}

// OTPRepository is the persistence port for pending code challenges.
type OTPRepository interface {
	Save(ctx context.Context, c *domain.OTPChallenge) error
	LatestByEmail(ctx context.Context, email string) (*domain.OTPChallenge, error)
	AddAttempt(ctx context.Context, id string) (int, error)
	Delete(ctx context.Context, id string) error
	DeleteExpired(ctx context.Context) (int64, error)
}

// DocumentRepository is the persistence port for saved designs.
type DocumentRepository interface {
	CreateDocument(ctx context.Context, d *domain.Document) error
	DocumentByID(ctx context.Context, id string) (*domain.Document, error)
	DocumentsByOwner(ctx context.Context, ownerID string, limit, offset int) ([]domain.Document, error)
	UpdateDocument(ctx context.Context, d *domain.Document) error
	DeleteDocument(ctx context.Context, id string) error
	DocumentByShareToken(ctx context.Context, token string) (*domain.Document, error)
	SetShareToken(ctx context.Context, id, token string) error
}

// VersionRepository is the persistence port for document snapshots.
type VersionRepository interface {
	CreateVersion(ctx context.Context, v *domain.DocumentVersion) error
	VersionsByDocument(ctx context.Context, documentID string, limit int) ([]domain.DocumentVersion, error)
	VersionByID(ctx context.Context, id string) (*domain.DocumentVersion, error)
	LatestVersionTime(ctx context.Context, documentID string) (string, error)
	PruneVersions(ctx context.Context, documentID string, keep int) error
}

// CommentRepository is the persistence port for page comments.
type CommentRepository interface {
	CreateComment(ctx context.Context, c *domain.Comment) error
	CommentsByDocument(ctx context.Context, documentID string) ([]domain.Comment, error)
	SetCommentResolved(ctx context.Context, id string, resolved bool) error
	DeleteComment(ctx context.Context, id string) error
	CommentByID(ctx context.Context, id string) (*domain.Comment, error)
}

// CollabRepository is the persistence port for collaborators and invites.
type CollabRepository interface {
	AddCollaborator(ctx context.Context, c *domain.Collaborator) error
	RemoveCollaborator(ctx context.Context, documentID, userID string) error
	CollaboratorsByDocument(ctx context.Context, documentID string) ([]domain.Collaborator, error)
	CollaboratorRole(ctx context.Context, documentID, userID string) (string, error)
	DocumentsSharedWithUser(ctx context.Context, userID string) ([]domain.Document, error)
	CreateInvite(ctx context.Context, i *domain.Invite) error
	InviteByToken(ctx context.Context, token string) (*domain.Invite, error)
	DeleteInvite(ctx context.Context, token string) error
}

// BrandKitRepository is the persistence port for per-user brand kits.
type BrandKitRepository interface {
	BrandKitByUser(ctx context.Context, userID string) (*domain.BrandKit, error)
	UpsertBrandKit(ctx context.Context, kit *domain.BrandKit) error
}

// UploadRepository is the persistence port for user media metadata.
type UploadRepository interface {
	CreateUpload(ctx context.Context, u *domain.Upload) error
	UploadByID(ctx context.Context, id string) (*domain.Upload, error)
	UploadsByOwner(ctx context.Context, ownerID string, limit int) ([]domain.Upload, error)
	DeleteUpload(ctx context.Context, id string) error
}
