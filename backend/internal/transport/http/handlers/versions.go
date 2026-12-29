package handlers

import (
	"encoding/json"
	"errors"
	"net/http"
	"time"

	"github.com/gin-gonic/gin"

	"glybette.com/backend/internal/repository"
	"glybette.com/backend/internal/service"
)

type VersionHandler struct {
	versions *service.VersionService
	docs     *service.DocumentService
}

func NewVersionHandler(versions *service.VersionService, docs *service.DocumentService) *VersionHandler {
	return &VersionHandler{versions: versions, docs: docs}
}

type versionDTO struct {
	ID        string `json:"id"`
	Label     string `json:"label"`
	CreatedAt string `json:"createdAt"`
	Pages     int    `json:"pages"`
}

func versionErr(c *gin.Context, err error) {
	switch {
	case errors.Is(err, service.ErrVersionForbidden):
		c.JSON(http.StatusForbidden, gin.H{"error": err.Error()})
	case errors.Is(err, repository.ErrNotFound):
		c.JSON(http.StatusNotFound, gin.H{"error": "not found"})
	default:
		c.JSON(http.StatusInternalServerError, gin.H{"error": "something went wrong"})
	}
}

func (h *VersionHandler) List(c *gin.Context) {
	list, err := h.versions.List(c.Request.Context(), ownerID(c), c.Param("id"))
	if err != nil {
		versionErr(c, err)
		return
	}
	out := make([]versionDTO, 0, len(list))
	for _, v := range list {
		out = append(out, versionDTO{
			ID:        v.ID,
			Label:     v.Label,
			CreatedAt: v.CreatedAt.UTC().Format(time.RFC3339),
			Pages:     countPages(v.Data),
		})
	}
	c.JSON(http.StatusOK, gin.H{"versions": out})
}

// Milestone writes a labeled snapshot of the document's current state.
func (h *VersionHandler) Milestone(c *gin.Context) {
	var body struct {
		Label string `json:"label"`
	}
	_ = c.ShouldBindJSON(&body)
	doc, err := h.docs.Get(c.Request.Context(), ownerID(c), c.Param("id"))
	if err != nil {
		versionErr(c, err)
		return
	}
	if err := h.versions.Milestone(c.Request.Context(), doc.ID, doc.Data, body.Label); err != nil {
		versionErr(c, err)
		return
	}
	c.JSON(http.StatusCreated, gin.H{"ok": true})
}

// Restore returns the snapshot payload — the client writes it back as a new
// save through the normal update path, so restoring itself becomes history.
func (h *VersionHandler) Restore(c *gin.Context) {
	v, err := h.versions.VersionForRestore(c.Request.Context(), ownerID(c), c.Param("versionId"))
	if err != nil {
		versionErr(c, err)
		return
	}
	c.JSON(http.StatusOK, gin.H{"data": v.Data})
}

func countPages(data string) int {
	// cheap structural count — avoids a full payload dependency in transport
	n := 0
	depth := 0
	inPages := false
	for i := 0; i < len(data); i++ {
		if i+8 < len(data) && data[i:i+8] == `"pages":` {
			inPages = true
		}
		if inPages {
			switch data[i] {
			case '[':
				depth++
			case ']':
				depth--
			case '{':
				if depth == 1 {
					n++
				}
			}
		}
	}
	return n
}

type CommentHandler struct {
	comments *service.CommentService
	hub      *CollabHub
}

func NewCommentHandler(comments *service.CommentService, hub *CollabHub) *CommentHandler {
	return &CommentHandler{comments: comments, hub: hub}
}

// publish fires the comment event into every open editing session — comments
// write over REST but must render live for collaborators, exactly like cursors.
func (h *CommentHandler) publish(docID, event string, payload any) {
	if h.hub == nil {
		return
	}
	raw, err := json.Marshal(payload)
	if err != nil {
		return
	}
	h.hub.BroadcastToDoc(docID, wsMessage{Type: event, Data: raw})
}

type commentDTO struct {
	ID         string  `json:"id"`
	PageID     string  `json:"pageId"`
	AuthorName string  `json:"authorName"`
	Body       string  `json:"body"`
	X          float64 `json:"x"`
	Y          float64 `json:"y"`
	Resolved   bool    `json:"resolved"`
	CreatedAt  string  `json:"createdAt"`
}

func commentErr(c *gin.Context, err error) {
	switch {
	case errors.Is(err, service.ErrCommentForbidden):
		c.JSON(http.StatusForbidden, gin.H{"error": err.Error()})
	case errors.Is(err, service.ErrEmptyComment):
		c.JSON(http.StatusBadRequest, gin.H{"error": err.Error()})
	case errors.Is(err, repository.ErrNotFound):
		c.JSON(http.StatusNotFound, gin.H{"error": "not found"})
	default:
		c.JSON(http.StatusInternalServerError, gin.H{"error": "something went wrong"})
	}
}

func (h *CommentHandler) List(c *gin.Context) {
	list, err := h.comments.List(c.Request.Context(), ownerID(c), c.Param("id"))
	if err != nil {
		commentErr(c, err)
		return
	}
	out := make([]commentDTO, 0, len(list))
	for _, cm := range list {
		out = append(out, commentDTO{
			ID: cm.ID, PageID: cm.PageID, AuthorName: cm.AuthorName, Body: cm.Body,
			X: cm.X, Y: cm.Y, Resolved: cm.Resolved,
			CreatedAt: cm.CreatedAt.UTC().Format(time.RFC3339),
		})
	}
	c.JSON(http.StatusOK, gin.H{"comments": out})
}

func (h *CommentHandler) Add(c *gin.Context) {
	var body struct {
		PageID string  `json:"pageId"`
		Body   string  `json:"body"`
		X      float64 `json:"x"`
		Y      float64 `json:"y"`
	}
	if err := c.ShouldBindJSON(&body); err != nil {
		c.JSON(http.StatusBadRequest, gin.H{"error": "invalid payload"})
		return
	}
	cm, err := h.comments.Add(c.Request.Context(), ownerID(c), c.Param("id"), body.PageID, body.Body, body.X, body.Y)
	if err != nil {
		commentErr(c, err)
		return
	}
	dto := commentDTO{
		ID: cm.ID, PageID: cm.PageID, AuthorName: cm.AuthorName, Body: cm.Body,
		X: cm.X, Y: cm.Y, Resolved: cm.Resolved,
		CreatedAt: cm.CreatedAt.UTC().Format(time.RFC3339),
	}
	h.publish(c.Param("id"), "comment-added", dto)
	c.JSON(http.StatusCreated, gin.H{"comment": dto})
}

func (h *CommentHandler) Resolve(c *gin.Context) {
	var body struct {
		Resolved bool `json:"resolved"`
	}
	if err := c.ShouldBindJSON(&body); err != nil {
		c.JSON(http.StatusBadRequest, gin.H{"error": "invalid payload"})
		return
	}
	if err := h.comments.Resolve(c.Request.Context(), ownerID(c), c.Param("commentId"), body.Resolved); err != nil {
		commentErr(c, err)
		return
	}
	h.publish(c.Param("id"), "comment-resolved", gin.H{"id": c.Param("commentId"), "resolved": body.Resolved})
	c.JSON(http.StatusOK, gin.H{"ok": true})
}

func (h *CommentHandler) Delete(c *gin.Context) {
	if err := h.comments.Delete(c.Request.Context(), ownerID(c), c.Param("commentId")); err != nil {
		commentErr(c, err)
		return
	}
	h.publish(c.Param("id"), "comment-deleted", gin.H{"id": c.Param("commentId")})
	c.JSON(http.StatusNoContent, gin.H{})
}
