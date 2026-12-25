package handlers

import (
	"net/http"

	"glybette.com/backend/internal/service"

	"github.com/gin-gonic/gin"
)

type FontsHandler struct {
	fonts *service.FontService
}

func NewFontsHandler(fonts *service.FontService) *FontsHandler {
	return &FontsHandler{fonts: fonts}
}

// List serves the font catalog — public data, no auth required, so the
// picker can populate before any session exists.
func (h *FontsHandler) List(c *gin.Context) {
	c.Header("Cache-Control", "public, max-age=3600")
	c.JSON(http.StatusOK, gin.H{"fonts": h.fonts.Catalog()})
}
