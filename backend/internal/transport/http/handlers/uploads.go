package handlers

import (
	"errors"
	"net/http"
	"time"

	"github.com/gin-gonic/gin"

	"glybette.com/backend/internal/service"
)

type UploadHandler struct {
	svc *service.UploadService
}

func NewUploadHandler(svc *service.UploadService) *UploadHandler {
	return &UploadHandler{svc: svc}
}

type uploadDTO struct {
	ID        string `json:"id"`
	Filename  string `json:"filename"`
	Mime      string `json:"mime"`
	Size      int64  `json:"size"`
	URL       string `json:"url"`
	CreatedAt string `json:"createdAt"`
}

func uploadError(c *gin.Context, err error) {
	switch {
	case errors.Is(err, service.ErrUploadNotFound):
		c.JSON(http.StatusNotFound, gin.H{"error": err.Error()})
	case errors.Is(err, service.ErrUploadTooLarge), errors.Is(err, service.ErrUploadType):
		c.JSON(http.StatusBadRequest, gin.H{"error": err.Error()})
	default:
		c.JSON(http.StatusInternalServerError, gin.H{"error": "something went wrong"})
	}
}

func dtoOf(id, filename, mime string, size int64, created time.Time) uploadDTO {
	return uploadDTO{
		ID: id, Filename: filename, Mime: mime, Size: size,
		URL:       "/api/v1/media/" + id,
		CreatedAt: created.UTC().Format(time.RFC3339),
	}
}

// Upload accepts multipart media — field name "file". One file per request
// keeps progress accounting honest on the client.
func (h *UploadHandler) Upload(c *gin.Context) {
	file, header, err := c.Request.FormFile("file")
	if err != nil {
		c.JSON(http.StatusBadRequest, gin.H{"error": "missing file field"})
		return
	}
	defer file.Close()
	u, err := h.svc.Store(c.Request.Context(), ownerID(c), header.Filename, file)
	if err != nil {
		uploadError(c, err)
		return
	}
	c.JSON(http.StatusCreated, gin.H{"upload": dtoOf(u.ID, u.Filename, u.Mime, u.Size, u.CreatedAt)})
}

func (h *UploadHandler) List(c *gin.Context) {
	uploads, err := h.svc.List(c.Request.Context(), ownerID(c))
	if err != nil {
		uploadError(c, err)
		return
	}
	out := make([]uploadDTO, 0, len(uploads))
	for _, u := range uploads {
		out = append(out, dtoOf(u.ID, u.Filename, u.Mime, u.Size, u.CreatedAt))
	}
	c.JSON(http.StatusOK, gin.H{"uploads": out})
}

func (h *UploadHandler) Delete(c *gin.Context) {
	if err := h.svc.Delete(c.Request.Context(), ownerID(c), c.Param("id")); err != nil {
		uploadError(c, err)
		return
	}
	c.Status(http.StatusNoContent)
}

// Serve streams media bytes publicly — the unguessable id is the capability,
// so shared decks can embed their images without a session. SVG gets a
// download disposition instead of inline rendering: stored markup must
// never execute in the origin context.
func (h *UploadHandler) Serve(c *gin.Context) {
	u, path, err := h.svc.Resolve(c.Request.Context(), c.Param("id"))
	if err != nil {
		uploadError(c, err)
		return
	}
	c.Header("Cache-Control", "public, max-age=31536000, immutable")
	c.Header("X-Content-Type-Options", "nosniff")
	if u.Mime == "image/svg+xml" {
		c.Header("Content-Disposition", "attachment")
	}
	c.File(path)
}
