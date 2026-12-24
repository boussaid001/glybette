// Package handlers contains the HTTP transport adapters.
package handlers

import (
	"net/http"
	"net/mail"
	"strconv"

	"github.com/gin-gonic/gin"

	"glybette.com/backend/internal/domain"
	"glybette.com/backend/internal/service"
	mw "glybette.com/backend/internal/transport/http/middleware"
)

type AuthHandler struct {
	svc *service.AuthService
}

func NewAuthHandler(svc *service.AuthService) *AuthHandler {
	return &AuthHandler{svc: svc}
}

type userDTO struct {
	ID       string      `json:"id"`
	Email    string      `json:"email"`
	Name     string      `json:"name"`
	Role     domain.Role `json:"role"`
	Provider string      `json:"provider"`
}

func toDTO(u *domain.User) userDTO {
	return userDTO{ID: u.ID, Email: u.Email, Name: u.Name, Role: u.Role, Provider: u.Provider}
}

func validEmail(raw string) bool {
	if len(raw) > 254 {
		return false
	}
	_, err := mail.ParseAddress(raw)
	return err == nil
}

func (h *AuthHandler) RequestCode(c *gin.Context) {
	var body struct {
		Email string `json:"email" binding:"required"`
	}
	if err := c.ShouldBindJSON(&body); err != nil || !validEmail(body.Email) {
		c.JSON(http.StatusBadRequest, gin.H{"error": "a valid email is required"})
		return
	}

	err := h.svc.RequestCode(c.Request.Context(), body.Email)
	switch {
	case err == nil:
		c.JSON(http.StatusAccepted, gin.H{"sent": true})
	case err == service.ErrRateLimited:
		c.JSON(http.StatusTooManyRequests, gin.H{"error": err.Error()})
	case err == service.ErrMailFailed:
		c.JSON(http.StatusBadGateway, gin.H{"error": err.Error()})
	default:
		c.JSON(http.StatusInternalServerError, gin.H{"error": "something went wrong"})
	}
}

func (h *AuthHandler) VerifyCode(c *gin.Context) {
	var body struct {
		Email string `json:"email" binding:"required"`
		Code  string `json:"code" binding:"required,len=6"`
	}
	if err := c.ShouldBindJSON(&body); err != nil || !validEmail(body.Email) {
		c.JSON(http.StatusBadRequest, gin.H{"error": "email and 6-digit code required"})
		return
	}

	tok, user, err := h.svc.VerifyCode(c.Request.Context(), body.Email, body.Code)
	switch {
	case err == nil:
		c.JSON(http.StatusOK, gin.H{"token": tok, "user": toDTO(user)})
	case err == service.ErrCodeInvalid,
		err == service.ErrCodeExpired,
		err == service.ErrTooManyTries:
		c.JSON(http.StatusUnauthorized, gin.H{"error": err.Error()})
	default:
		c.JSON(http.StatusInternalServerError, gin.H{"error": "something went wrong"})
	}
}

// OAuthBegin redirects to the provider consent screen. The CSRF state lives
// in a short-lived HttpOnly cookie.
func (h *AuthHandler) OAuthBegin(c *gin.Context) {
	provider := c.Param("provider")
	callback := callbackURI(c, provider)

	url, state, err := h.svc.OAuthBegin(provider, callback)
	if err != nil {
		c.JSON(http.StatusNotImplemented,
			gin.H{"error": "provider not configured yet"})
		return
	}

	c.SetCookie("oauth_state", state, 600, "/",
		"", c.Request.TLS != nil, true)
	c.Redirect(http.StatusFound, url)
}

func (h *AuthHandler) OAuthCallback(c *gin.Context) {
	provider := c.Param("provider")
	state := c.Query("state")
	code := c.Query("code")

	cookie, err := c.Cookie("oauth_state")
	c.SetCookie("oauth_state", "", -1, "/", "", c.Request.TLS != nil, true)
	if err != nil || cookie == "" || cookie != state || state == "" {
		c.JSON(http.StatusBadRequest, gin.H{"error": "invalid oauth state"})
		return
	}
	if code == "" {
		c.JSON(http.StatusBadRequest, gin.H{"error": "missing code"})
		return
	}

	tok, user, err := h.svc.OAuthComplete(c.Request.Context(), provider, code, callbackURI(c, provider))
	if err != nil {
		c.JSON(http.StatusBadGateway, gin.H{"error": "sign-in failed"})
		return
	}
	// Hand the session to the SPA through the URL fragment. Host-relative so
	// the same code serves localhost (vite proxy) and production.
	scheme := "http"
	if c.Request.TLS != nil || c.GetHeader("X-Forwarded-Proto") == "https" {
		scheme = "https"
	}
	c.Redirect(http.StatusFound,
		scheme+"://"+c.Request.Host+"/app#token="+tok+"&role="+string(user.Role))
}

func callbackURI(c *gin.Context, provider string) string {
	scheme := "http"
	if c.Request.TLS != nil || c.GetHeader("X-Forwarded-Proto") == "https" {
		scheme = "https"
	}
	return scheme + "://" + c.Request.Host + "/api/v1/auth/oauth/" + provider + "/callback"
}

func (h *AuthHandler) Me(c *gin.Context) {
	claims, _ := c.Get("claims")
	cl, ok := claims.(*mw.Claims)
	if !ok {
		c.JSON(http.StatusUnauthorized, gin.H{"error": "unauthenticated"})
		return
	}
	user, err := h.svc.Me(c.Request.Context(), cl.UserID)
	if err != nil {
		c.JSON(http.StatusNotFound, gin.H{"error": "user not found"})
		return
	}
	c.JSON(http.StatusOK, gin.H{"user": toDTO(user)})
}

// ListUsers is the admin-only directory.
func (h *AuthHandler) ListUsers(c *gin.Context) {
	limit, _ := strconv.Atoi(c.DefaultQuery("limit", "50"))
	offset, _ := strconv.Atoi(c.DefaultQuery("offset", "0"))
	users, total, err := h.svc.ListUsers(c.Request.Context(), limit, offset)
	if err != nil {
		c.JSON(http.StatusInternalServerError, gin.H{"error": "something went wrong"})
		return
	}
	dtos := make([]userDTO, len(users))
	for i := range users {
		dtos[i] = toDTO(&users[i])
	}
	c.JSON(http.StatusOK, gin.H{"users": dtos, "total": total})
}
