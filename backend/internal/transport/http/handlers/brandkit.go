package handlers

import (
	"errors"
	"net/http"
	"time"

	"github.com/gin-gonic/gin"

	"glybette.com/backend/internal/domain"
	"glybette.com/backend/internal/service"
)

type BrandKitHandler struct {
	svc *service.BrandKitService
}

func NewBrandKitHandler(svc *service.BrandKitService) *BrandKitHandler {
	return &BrandKitHandler{svc: svc}
}

type brandKitDTO struct {
	Colors        []string `json:"colors"`
	DisplayFont   string   `json:"displayFont"`
	BodyFont      string   `json:"bodyFont"`
	LogoUploadIDs []string `json:"logoUploadIds"`
	UpdatedAt     string   `json:"updatedAt,omitempty"`
}

func brandKitOut(kit *domain.BrandKit) brandKitDTO {
	dto := brandKitDTO{
		Colors:        kit.Colors,
		DisplayFont:   kit.DisplayFont,
		BodyFont:      kit.BodyFont,
		LogoUploadIDs: kit.LogoUploadIDs,
	}
	if !kit.UpdatedAt.IsZero() {
		dto.UpdatedAt = kit.UpdatedAt.UTC().Format(time.RFC3339)
	}
	if dto.Colors == nil {
		dto.Colors = []string{}
	}
	if dto.LogoUploadIDs == nil {
		dto.LogoUploadIDs = []string{}
	}
	return dto
}

func (h *BrandKitHandler) Get(c *gin.Context) {
	kit, err := h.svc.Get(c.Request.Context(), ownerID(c))
	if err != nil {
		c.JSON(http.StatusInternalServerError, gin.H{"error": "something went wrong"})
		return
	}
	c.JSON(http.StatusOK, gin.H{"brandKit": brandKitOut(kit)})
}

func (h *BrandKitHandler) Put(c *gin.Context) {
	var body brandKitDTO
	if err := c.ShouldBindJSON(&body); err != nil {
		c.JSON(http.StatusBadRequest, gin.H{"error": "invalid payload"})
		return
	}
	kit := &domain.BrandKit{
		UserID:        ownerID(c),
		Colors:        body.Colors,
		DisplayFont:   body.DisplayFont,
		BodyFont:      body.BodyFont,
		LogoUploadIDs: body.LogoUploadIDs,
	}
	if err := h.svc.Put(c.Request.Context(), kit); err != nil {
		if errors.Is(err, service.ErrInvalidBrandKit) {
			c.JSON(http.StatusBadRequest, gin.H{"error": err.Error()})
			return
		}
		c.JSON(http.StatusInternalServerError, gin.H{"error": "something went wrong"})
		return
	}
	c.JSON(http.StatusOK, gin.H{"brandKit": brandKitOut(kit)})
}
