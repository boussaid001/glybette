package handlers

import (
	"errors"
	"net/http"
	"strconv"
	"time"

	"github.com/gin-gonic/gin"

	"glybette.com/backend/internal/service"
	mw "glybette.com/backend/internal/transport/http/middleware"
)

type DocumentHandler struct {
	svc      *service.DocumentService
	versions *service.VersionService
}

func NewDocumentHandler(svc *service.DocumentService, versions *service.VersionService) *DocumentHandler {
	return &DocumentHandler{svc: svc, versions: versions}
}

type documentDTO struct {
	ID         string `json:"id"`
	Title      string `json:"title"`
	Type       string `json:"type"`
	Width      int    `json:"width"`
	Height     int    `json:"height"`
	Data       string `json:"data,omitempty"`
	ShareToken string `json:"shareToken,omitempty"`
	CreatedAt  string `json:"createdAt"`
	UpdatedAt  string `json:"updatedAt"`
}

func documentDTOFrom(id, title, typ string, width, height int, data, shareToken string, created, updated time.Time) documentDTO {
	return documentDTO{
		ID: id, Title: title, Type: typ, Width: width, Height: height,
		Data: data, ShareToken: shareToken,
		CreatedAt: created.UTC().Format(time.RFC3339),
		UpdatedAt: updated.UTC().Format(time.RFC3339),
	}
}

func ownerID(c *gin.Context) string {
	raw, ok := c.Get("claims")
	if !ok {
		return ""
	}
	if claims, ok := raw.(*mw.Claims); ok {
		return claims.UserID
	}
	return ""
}

func documentError(c *gin.Context, err error) {
	switch {
	case errors.Is(err, service.ErrDocumentNotFound):
		c.JSON(http.StatusNotFound, gin.H{"error": err.Error()})
	case errors.Is(err, service.ErrDocumentTooBig),
		errors.Is(err, service.ErrTitleTooLong),
		errors.Is(err, service.ErrInvalidDocument):
		c.JSON(http.StatusBadRequest, gin.H{"error": err.Error()})
	default:
		c.JSON(http.StatusInternalServerError, gin.H{"error": "something went wrong"})
	}
}

// List returns the caller's documents — metadata only, no scene payloads,
// so the dashboard list stays cheap.
func (h *DocumentHandler) List(c *gin.Context) {
	limit, _ := strconv.Atoi(c.DefaultQuery("limit", "50"))
	offset, _ := strconv.Atoi(c.Query("offset"))
	docs, err := h.svc.List(c.Request.Context(), ownerID(c), limit, offset)
	if err != nil {
		documentError(c, err)
		return
	}
	out := make([]documentDTO, 0, len(docs))
	for _, d := range docs {
		out = append(out, documentDTOFrom(d.ID, d.Title, d.Type, d.Width, d.Height, "", d.ShareToken, d.CreatedAt, d.UpdatedAt))
	}
	c.JSON(http.StatusOK, gin.H{"documents": out})
}

type createDocumentBody struct {
	Title  string `json:"title"`
	Type   string `json:"type"`
	Width  int    `json:"width"`
	Height int    `json:"height"`
	Data   string `json:"data"`
}

func (h *DocumentHandler) Create(c *gin.Context) {
	var body createDocumentBody
	if err := c.ShouldBindJSON(&body); err != nil {
		c.JSON(http.StatusBadRequest, gin.H{"error": "invalid request"})
		return
	}
	d, err := h.svc.Create(c.Request.Context(), ownerID(c), body.Title, body.Type, body.Width, body.Height, body.Data)
	if err != nil {
		documentError(c, err)
		return
	}
	c.JSON(http.StatusCreated, gin.H{"document": documentDTOFrom(d.ID, d.Title, d.Type, d.Width, d.Height, d.Data, d.ShareToken, d.CreatedAt, d.UpdatedAt)})
}

func (h *DocumentHandler) Get(c *gin.Context) {
	d, err := h.svc.Get(c.Request.Context(), ownerID(c), c.Param("id"))
	if err != nil {
		documentError(c, err)
		return
	}
	c.JSON(http.StatusOK, gin.H{"document": documentDTOFrom(d.ID, d.Title, d.Type, d.Width, d.Height, d.Data, d.ShareToken, d.CreatedAt, d.UpdatedAt)})
}

type updateDocumentBody struct {
	Title string `json:"title"`
	Data  string `json:"data"`
}

func (h *DocumentHandler) Update(c *gin.Context) {
	var body updateDocumentBody
	if err := c.ShouldBindJSON(&body); err != nil {
		c.JSON(http.StatusBadRequest, gin.H{"error": "invalid request"})
		return
	}
	d, err := h.svc.Update(c.Request.Context(), ownerID(c), c.Param("id"), body.Title, body.Data)
	if err != nil {
		documentError(c, err)
		return
	}
	// best-effort snapshot — rate-limited inside the service; a snapshot
	// failure must never fail the save itself
	if h.versions != nil {
		_ = h.versions.SnapshotIfDue(c.Request.Context(), d.ID, body.Data)
	}
	c.JSON(http.StatusOK, gin.H{"document": documentDTOFrom(d.ID, d.Title, d.Type, d.Width, d.Height, "", d.ShareToken, d.CreatedAt, d.UpdatedAt)})
}

type shareDocumentBody struct {
	Enable bool `json:"enable"`
}

// Share toggles the public view link. The token is returned so the client
// can build the share URL; it stays stable across re-enables.
func (h *DocumentHandler) Share(c *gin.Context) {
	var body shareDocumentBody
	if err := c.ShouldBindJSON(&body); err != nil {
		c.JSON(http.StatusBadRequest, gin.H{"error": "invalid request"})
		return
	}
	d, err := h.svc.Share(c.Request.Context(), ownerID(c), c.Param("id"), body.Enable)
	if err != nil {
		documentError(c, err)
		return
	}
	c.JSON(http.StatusOK, gin.H{"shareToken": d.ShareToken})
}

// PublicView serves a shared document without auth — read-only by
// construction since the token only ever resolves to a full payload GET.
func (h *DocumentHandler) PublicView(c *gin.Context) {
	d, err := h.svc.Shared(c.Request.Context(), c.Param("token"))
	if err != nil {
		documentError(c, err)
		return
	}
	c.JSON(http.StatusOK, gin.H{"document": documentDTOFrom(d.ID, d.Title, d.Type, d.Width, d.Height, d.Data, d.ShareToken, d.CreatedAt, d.UpdatedAt)})
}

func (h *DocumentHandler) Delete(c *gin.Context) {
	if err := h.svc.Delete(c.Request.Context(), ownerID(c), c.Param("id")); err != nil {
		documentError(c, err)
		return
	}
	c.Status(http.StatusNoContent)
}
