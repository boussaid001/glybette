// Package handlers contains the HTTP transport adapters.
package handlers

import (
	"errors"
	"net/http"
	"net/mail"
	"strconv"
	"time"

	"github.com/gin-gonic/gin"

	"glybette.com/backend/internal/config"
	"glybette.com/backend/internal/domain"
	"glybette.com/backend/internal/service"
	mw "glybette.com/backend/internal/transport/http/middleware"
)

const (
	accessCookie  = "glybette_access"
	refreshCookie = "glybette_refresh"
)

type AuthHandler struct {
	svc *service.AuthService
	cfg *config.Config
}

func NewAuthHandler(cfg *config.Config, svc *service.AuthService) *AuthHandler {
	return &AuthHandler{svc: svc, cfg: cfg}
}

func secureRequest(c *gin.Context) bool {
	return c.Request.TLS != nil || c.GetHeader("X-Forwarded-Proto") == "https"
}

// setSession writes the pair as HttpOnly cookies — never readable from JS.
// The refresh cookie is Strict and scoped to the auth endpoints only.
func (h *AuthHandler) setSession(c *gin.Context, s *service.Session) {
	secure := secureRequest(c)
	http.SetCookie(c.Writer, &http.Cookie{
		Name: accessCookie, Value: s.AccessToken, Path: "/",
		MaxAge: int(h.cfg.JWTTTL.Seconds()), Expires: time.Now().Add(h.cfg.JWTTTL),
		HttpOnly: true, Secure: secure, SameSite: http.SameSiteLaxMode,
	})
	http.SetCookie(c.Writer, &http.Cookie{
		Name: refreshCookie, Value: s.RefreshToken, Path: "/api/v1/auth",
		MaxAge: int(h.cfg.RefreshTTL.Seconds()), Expires: time.Now().Add(h.cfg.RefreshTTL),
		HttpOnly: true, Secure: secure, SameSite: http.SameSiteStrictMode,
	})
}

func clearSession(c *gin.Context) {
	secure := secureRequest(c)
	http.SetCookie(c.Writer, &http.Cookie{
		Name: accessCookie, Path: "/", MaxAge: -1,
		HttpOnly: true, Secure: secure, SameSite: http.SameSiteLaxMode,
	})
	http.SetCookie(c.Writer, &http.Cookie{
		Name: refreshCookie, Path: "/api/v1/auth", MaxAge: -1,
		HttpOnly: true, Secure: secure, SameSite: http.SameSiteStrictMode,
	})
}

func readRefresh(c *gin.Context) string {
	raw, err := c.Cookie(refreshCookie)
	if err != nil {
		return ""
	}
	return raw
}

type userDTO struct {
	ID        string      `json:"id"`
	Email     string      `json:"email"`
	Name      string      `json:"name"`
	Role      domain.Role `json:"role"`
	Provider  string      `json:"provider"`
	AvatarURL string      `json:"avatarUrl"`
}

func toDTO(u *domain.User) userDTO {
	return userDTO{ID: u.ID, Email: u.Email, Name: u.Name, Role: u.Role, Provider: u.Provider, AvatarURL: u.AvatarURL}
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
	case errors.Is(err, service.ErrRateLimited):
		c.JSON(http.StatusTooManyRequests, gin.H{
			"error":       err.Error(),
			"retry_after": service.RetryAfter(err),
		})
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

	session, err := h.svc.VerifyCode(c.Request.Context(), body.Email, body.Code)
	switch {
	case err == nil:
		h.setSession(c, session)
		c.JSON(http.StatusOK, gin.H{"user": toDTO(session.User)})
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

	session, err := h.svc.OAuthComplete(c.Request.Context(), provider, code, callbackURI(c, provider))
	if err != nil {
		c.JSON(http.StatusBadGateway, gin.H{"error": "sign-in failed"})
		return
	}
	h.setSession(c, session)
	c.Redirect(http.StatusFound, "/dashboard")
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

// Login authenticates the credential account (seeded admin) by password.
func (h *AuthHandler) Login(c *gin.Context) {
	var body struct {
		Email    string `json:"email" binding:"required"`
		Password string `json:"password" binding:"required"`
	}
	if err := c.ShouldBindJSON(&body); err != nil || !validEmail(body.Email) ||
		len(body.Password) > 128 {
		c.JSON(http.StatusBadRequest, gin.H{"error": "email and password required"})
		return
	}
	session, err := h.svc.PasswordLogin(c.Request.Context(), body.Email, body.Password)
	if err != nil {
		c.JSON(http.StatusUnauthorized, gin.H{"error": err.Error()})
		return
	}
	h.setSession(c, session)
	c.JSON(http.StatusOK, gin.H{"user": toDTO(session.User)})
}

// Refresh rotates the pair from the HttpOnly refresh cookie.
func (h *AuthHandler) Refresh(c *gin.Context) {
	session, err := h.svc.Refresh(c.Request.Context(), readRefresh(c))
	if err != nil {
		clearSession(c)
		c.JSON(http.StatusUnauthorized, gin.H{"error": err.Error()})
		return
	}
	h.setSession(c, session)
	c.JSON(http.StatusOK, gin.H{"user": toDTO(session.User)})
}

// Logout revokes the refresh token and clears both cookies.
func (h *AuthHandler) Logout(c *gin.Context) {
	h.svc.Logout(c.Request.Context(), readRefresh(c))
	clearSession(c)
	c.Status(http.StatusNoContent)
}
