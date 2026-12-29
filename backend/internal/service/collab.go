package service

import (
	"context"
	"crypto/rand"
	"encoding/hex"
	"errors"
	"log"

	"glybette.com/backend/internal/domain"
	"glybette.com/backend/internal/mail"
	"glybette.com/backend/internal/repository"
)

var (
	ErrCollabForbidden = errors.New("only the owner can manage sharing")
	ErrInviteInvalid   = errors.New("invalid invite link")
)

// CollabService manages collaborators and invites. Access rules:
// owner is implicit full control; collaborators act within their role;
// invite tokens are unguessable and single-role.
type CollabService struct {
	collabs repository.CollabRepository
	docs    repository.DocumentRepository
	users   repository.UserRepository
	mailer  mail.Mailer
	appURL  string
}

func NewCollabService(c repository.CollabRepository, d repository.DocumentRepository, u repository.UserRepository, mailer mail.Mailer, appURL string) *CollabService {
	return &CollabService{collabs: c, docs: d, users: u, mailer: mailer, appURL: appURL}
}

// Access resolves how a user may touch a document: "owner", "editor",
// "viewer", or "" for no access.
func (s *CollabService) Access(ctx context.Context, documentID, userID string) (string, error) {
	doc, err := s.docs.DocumentByID(ctx, documentID)
	if err != nil {
		return "", err
	}
	if doc.OwnerID == userID {
		return "owner", nil
	}
	role, err := s.collabs.CollaboratorRole(ctx, documentID, userID)
	if err == repository.ErrNotFound {
		return "", nil
	}
	if err != nil {
		return "", err
	}
	return role, nil
}

func (s *CollabService) ListCollaborators(ctx context.Context, documentID, requesterID string) ([]domain.Collaborator, error) {
	doc, err := s.docs.DocumentByID(ctx, documentID)
	if err != nil {
		return nil, err
	}
	if doc.OwnerID != requesterID {
		return nil, ErrCollabForbidden
	}
	out, err := s.collabs.CollaboratorsByDocument(ctx, documentID)
	if out == nil {
		out = []domain.Collaborator{}
	}
	return out, err
}

func (s *CollabService) RemoveCollaborator(ctx context.Context, documentID, userID, requesterID string) error {
	doc, err := s.docs.DocumentByID(ctx, documentID)
	if err != nil {
		return err
	}
	if doc.OwnerID != requesterID && userID != requesterID {
		return ErrCollabForbidden
	}
	return s.collabs.RemoveCollaborator(ctx, documentID, userID)
}

func (s *CollabService) SharedWithMe(ctx context.Context, userID string) ([]domain.Document, error) {
	out, err := s.collabs.DocumentsSharedWithUser(ctx, userID)
	if out == nil {
		out = []domain.Document{}
	}
	return out, err
}

// CreateInvite mints a single-role token. When an email is given and matches
// a registered user, that user becomes a collaborator immediately — the
// token still works as a shareable fallback link.
func (s *CollabService) CreateInvite(ctx context.Context, documentID, requesterID, role, email string) (*domain.Invite, error) {
	doc, err := s.docs.DocumentByID(ctx, documentID)
	if err != nil {
		return nil, err
	}
	if doc.OwnerID != requesterID {
		return nil, ErrCollabForbidden
	}
	if role != domain.RoleEditor && role != domain.RoleViewer {
		return nil, errors.New("role must be viewer or editor")
	}
	tokenBytes := make([]byte, 16)
	if _, err := rand.Read(tokenBytes); err != nil {
		return nil, err
	}
	invite := &domain.Invite{
		Token:      hex.EncodeToString(tokenBytes),
		DocumentID: documentID,
		Role:       role,
		Email:      email,
		CreatedBy:  requesterID,
	}
	if err := s.collabs.CreateInvite(ctx, invite); err != nil {
		return nil, err
	}
	if email != "" {
		if user, err := s.users.ByEmail(ctx, email); err == nil && user.ID != doc.OwnerID {
			_ = s.collabs.AddCollaborator(ctx, &domain.Collaborator{
				DocumentID: documentID, UserID: user.ID, Role: role,
			})
		}
		s.sendInviteEmail(ctx, requesterID, email, doc.Title, role, invite.Token)
	}
	return invite, nil
}

// sendInviteEmail delivers the join link — fire-and-logged, never fatal:
// the token is already returned to the owner who can share it manually.
func (s *CollabService) sendInviteEmail(ctx context.Context, inviterID, toEmail, docTitle, role, token string) {
	if s.mailer == nil {
		return
	}
	name := ""
	if inviter, err := s.users.ByID(ctx, inviterID); err == nil {
		name = inviter.Name
		if name == "" {
			name = inviter.Email
		}
	}
	joinURL := s.appURL + "/join/" + token
	body := mail.InviteEmail(name, docTitle, role, joinURL)
	if err := s.mailer.Send(ctx, toEmail, "You've been invited to collaborate on Glybette", body); err != nil {
		log.Printf("invite email to %s failed: %v", toEmail, err)
	}
}

// AcceptInvite converts a token into collaborator access for the logged-in user.
func (s *CollabService) AcceptInvite(ctx context.Context, token, userID string) (*domain.Document, string, error) {
	invite, err := s.collabs.InviteByToken(ctx, token)
	if err != nil {
		return nil, "", ErrInviteInvalid
	}
	doc, err := s.docs.DocumentByID(ctx, invite.DocumentID)
	if err != nil {
		return nil, "", err
	}
	if doc.OwnerID != userID {
		if err := s.collabs.AddCollaborator(ctx, &domain.Collaborator{
			DocumentID: invite.DocumentID, UserID: userID, Role: invite.Role,
		}); err != nil {
			return nil, "", err
		}
	}
	return doc, invite.Role, nil
}
