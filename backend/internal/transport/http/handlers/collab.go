package handlers

import (
	"errors"
	"net/http"

	"github.com/gin-gonic/gin"

	"glybette.com/backend/internal/domain"
	"glybette.com/backend/internal/repository"
	"glybette.com/backend/internal/service"
)

type CollabHandler struct {
	collabs *service.CollabService
}

func NewCollabHandler(collabs *service.CollabService) *CollabHandler {
	return &CollabHandler{collabs: collabs}
}

type collaboratorDTO struct {
	UserID    string `json:"userId"`
	Role      string `json:"role"`
	Email     string `json:"email"`
	Name      string `json:"name"`
	AvatarURL string `json:"avatarUrl"`
	CreatedAt string `json:"createdAt"`
}

type inviteDTO struct {
	Token string `json:"token"`
	Role  string `json:"role"`
	Email string `json:"email"`
}

// GET /documents/:id/collaborators — owner only.
func (h *CollabHandler) List(c *gin.Context) {
	userID := ownerID(c)
	docID := c.Param("id")
	list, err := h.collabs.ListCollaborators(c.Request.Context(), docID, userID)
	if err != nil {
		writeCollabError(c, err)
		return
	}
	out := make([]collaboratorDTO, 0, len(list))
	for _, collab := range list {
		out = append(out, collaboratorDTO{
			UserID: collab.UserID, Role: collab.Role, Email: collab.UserEmail,
			Name: collab.UserName, AvatarURL: collab.AvatarURL, CreatedAt: collab.CreatedAt.Format("2006-01-02T15:04:05Z07:00"),
		})
	}
	c.JSON(http.StatusOK, gin.H{"collaborators": out})
}

// DELETE /documents/:id/collaborators/:userId — owner, or the collaborator leaving.
func (h *CollabHandler) Remove(c *gin.Context) {
	userID := ownerID(c)
	if err := h.collabs.RemoveCollaborator(c.Request.Context(), c.Param("id"), c.Param("userId"), userID); err != nil {
		writeCollabError(c, err)
		return
	}
	c.JSON(http.StatusOK, gin.H{"ok": true})
}

// GET /documents/shared-with-me — everything others shared with the caller.
func (h *CollabHandler) SharedWithMe(c *gin.Context) {
	userID := ownerID(c)
	docs, err := h.collabs.SharedWithMe(c.Request.Context(), userID)
	if err != nil {
		writeCollabError(c, err)
		return
	}
	out := make([]documentDTO, 0, len(docs))
	for _, d := range docs {
		out = append(out, documentDTOFrom(d.ID, d.Title, d.Type, d.Width, d.Height, "", d.ShareToken, d.CreatedAt, d.UpdatedAt))
	}
	c.JSON(http.StatusOK, gin.H{"documents": out})
}

type createInviteRequest struct {
	Role  string `json:"role"`
	Email string `json:"email"`
}

// POST /documents/:id/invites — mint a role-scoped invite token.
func (h *CollabHandler) CreateInvite(c *gin.Context) {
	userID := ownerID(c)
	var req createInviteRequest
	if err := c.ShouldBindJSON(&req); err != nil {
		c.JSON(http.StatusBadRequest, gin.H{"error": "invalid body"})
		return
	}
	invite, err := h.collabs.CreateInvite(c.Request.Context(), c.Param("id"), userID, req.Role, req.Email)
	if err != nil {
		writeCollabError(c, err)
		return
	}
	c.JSON(http.StatusCreated, gin.H{"invite": inviteDTO{Token: invite.Token, Role: invite.Role, Email: invite.Email}})
}

type invitePreviewDTO struct {
	DocumentID    string `json:"documentId"`
	DocumentTitle string `json:"documentTitle"`
	Role          string `json:"role"`
	OwnerName     string `json:"ownerName"`
}

// POST /invites/:token/accept — convert the token into real access.
func (h *CollabHandler) AcceptInvite(c *gin.Context) {
	userID := ownerID(c)
	doc, role, err := h.collabs.AcceptInvite(c.Request.Context(), c.Param("token"), userID)
	if err != nil {
		writeCollabError(c, err)
		return
	}
	c.JSON(http.StatusOK, gin.H{
		"document": documentDTOFrom(doc.ID, doc.Title, doc.Type, doc.Width, doc.Height, "", doc.ShareToken, doc.CreatedAt, doc.UpdatedAt),
		"role":     role,
	})
}

func writeCollabError(c *gin.Context, err error) {
	switch {
	case errors.Is(err, service.ErrCollabForbidden):
		c.JSON(http.StatusForbidden, gin.H{"error": err.Error()})
	case errors.Is(err, service.ErrInviteInvalid):
		c.JSON(http.StatusNotFound, gin.H{"error": err.Error()})
	case errors.Is(err, repository.ErrNotFound), errors.Is(err, service.ErrDocumentNotFound):
		c.JSON(http.StatusNotFound, gin.H{"error": "document not found"})
	default:
		c.JSON(http.StatusInternalServerError, gin.H{"error": "internal error"})
	}
}

var _ = domain.RoleViewer // keep domain import anchored for role constants
