// Package http wires the middleware chain and routes — the composition root
// of the transport layer.
package http

import (
	"github.com/gin-gonic/gin"

	"glybette.com/backend/internal/config"
	"glybette.com/backend/internal/domain"
	"glybette.com/backend/internal/service"
	"glybette.com/backend/internal/token"
	"glybette.com/backend/internal/transport/http/handlers"
	mw "glybette.com/backend/internal/transport/http/middleware"
)

func NewRouter(cfg *config.Config, auth *service.AuthService, docs *service.DocumentService, issuer token.Issuer) *gin.Engine {
	if cfg.Env == "production" {
		gin.SetMode(gin.ReleaseMode)
	}
	r := gin.New()
	r.Use(gin.Recovery())
	r.Use(mw.Security())
	r.Use(mw.CORS(cfg.CORSOrigins))

	h := handlers.NewAuthHandler(cfg, auth)
	dh := handlers.NewDocumentHandler(docs)

	api := r.Group("/api/v1")
	{
		// Public share links — token is the capability, no auth required.
		api.GET("/shared/:token", dh.PublicView)

		api.GET("/health", func(c *gin.Context) {
			c.JSON(200, gin.H{"status": "ok"})
		})

		// Auth endpoints are the most attacked surface — tightest bucket.
		authRoutes := api.Group("/auth")
		authRoutes.Use(mw.RateLimit(cfg.RatePerMin))
		{
			authRoutes.POST("/otp/request", h.RequestCode)
			authRoutes.POST("/otp/verify", h.VerifyCode)
			authRoutes.POST("/login", h.Login)
			authRoutes.POST("/refresh", h.Refresh)
			authRoutes.POST("/logout", h.Logout)
			authRoutes.GET("/oauth/:provider", h.OAuthBegin)
			authRoutes.GET("/oauth/:provider/callback", h.OAuthCallback)
		}

		authed := api.Group("")
		authed.Use(mw.RequireAuth(func(raw string) (*mw.Claims, error) {
			c, err := issuer.Parse(raw)
			if err != nil {
				return nil, err
			}
			return &mw.Claims{UserID: c.UserID, Email: c.Email, Role: string(c.Role)}, nil
		}))
		{
			authed.GET("/me", h.Me)
			authed.GET("/admin/users",
				mw.RequireRole(string(domain.RoleAdmin)), h.ListUsers)

			authed.GET("/documents", dh.List)
			authed.POST("/documents", dh.Create)
			authed.GET("/documents/:id", dh.Get)
			authed.PUT("/documents/:id", dh.Update)
			authed.DELETE("/documents/:id", dh.Delete)
			authed.PUT("/documents/:id/share", dh.Share)
		}
	}
	return r
}
