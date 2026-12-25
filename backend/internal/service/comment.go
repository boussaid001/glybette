package service

import (
	"context"
	"errors"
	"strings"

	"glybette.com/backend/internal/domain"
	"glybette.com/backend/internal/repository"
)

var (
	ErrEmptyComment     = errors.New("comment body is empty")
	ErrCommentForbidden = errors.New("comment does not belong to your documents")
)

// CommentService owns pin-drop discussions on documents. Only the document
// owner participates for now — shared multiplayer threads arrive with the
// collaboration phase.
type CommentService struct {
	repo repository.CommentRepository
	docs repository.DocumentRepository
	// AccessOf, when set, extends participation beyond the owner —
	// collaborators in a multiplayer document must comment too.
	AccessOf func(ctx context.Context, docID, userID string) string
}

func NewCommentService(repo repository.CommentRepository, docs repository.DocumentRepository) *CommentService {
	return &CommentService{repo: repo, docs: docs}
}

func (s *CommentService) owns(ctx context.Context, userID, documentID string) bool {
	doc, err := s.docs.DocumentByID(ctx, documentID)
	if err != nil {
		return false
	}
	if doc.OwnerID == userID {
		return true
	}
	return s.AccessOf != nil && s.AccessOf(ctx, documentID, userID) != ""
}

func (s *CommentService) Add(ctx context.Context, authorID, documentID, pageID, body string, x, y float64) (*domain.Comment, error) {
	body = strings.TrimSpace(body)
	if body == "" {
		return nil, ErrEmptyComment
	}
	if len(body) > 2000 {
		body = body[:2000]
	}
	if !s.owns(ctx, authorID, documentID) {
		return nil, ErrCommentForbidden
	}
	c := &domain.Comment{
		ID: newID(), DocumentID: documentID, PageID: pageID,
		AuthorID: authorID, Body: body, X: x, Y: y,
	}
	if err := s.repo.CreateComment(ctx, c); err != nil {
		return nil, err
	}
	return s.repo.CommentByID(ctx, c.ID)
}

func (s *CommentService) List(ctx context.Context, userID, documentID string) ([]domain.Comment, error) {
	if !s.owns(ctx, userID, documentID) {
		return nil, ErrCommentForbidden
	}
	return s.repo.CommentsByDocument(ctx, documentID)
}

func (s *CommentService) Resolve(ctx context.Context, userID, commentID string, resolved bool) error {
	c, err := s.repo.CommentByID(ctx, commentID)
	if err != nil {
		return err
	}
	if !s.owns(ctx, userID, c.DocumentID) {
		return ErrCommentForbidden
	}
	return s.repo.SetCommentResolved(ctx, commentID, resolved)
}

func (s *CommentService) Delete(ctx context.Context, userID, commentID string) error {
	c, err := s.repo.CommentByID(ctx, commentID)
	if err != nil {
		return err
	}
	if !s.owns(ctx, userID, c.DocumentID) {
		return ErrCommentForbidden
	}
	return s.repo.DeleteComment(ctx, commentID)
}
