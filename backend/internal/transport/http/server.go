// Package http wires the middleware chain and routes — the composition root
// of the transport layer.
package http

import (
	"github.com/gin-gonic/gin"

	"glybette.com/backend/internal/config"
	"glybette.com/backend/internal/domain"
	"glybette.com/backend/internal/service"
	"glybette.com/backend/internal/service/assets"
	"glybette.com/backend/internal/token"
	"glybette.com/backend/internal/transport/http/handlers"
	mw "glybette.com/backend/internal/transport/http/middleware"
)

func NewRouter(cfg *config.Config, auth *service.AuthService, docs *service.DocumentService, uploads *service.UploadService, brandKits *service.BrandKitService, versions *service.VersionService, comments *service.CommentService, collabs *service.CollabService, userNameOf func(string) (string, string), issuer token.Issuer) *gin.Engine {
	if cfg.Env == "production" {
		gin.SetMode(gin.ReleaseMode)
	}
	r := gin.New()
	r.Use(gin.Recovery())
	r.Use(mw.Security())
	r.Use(mw.CORS(cfg.CORSOrigins))

	h := handlers.NewAuthHandler(cfg, auth)
	dh := handlers.NewDocumentHandler(docs, versions)
	uh := handlers.NewUploadHandler(uploads)
	bh := handlers.NewBrandKitHandler(brandKits)
	vh := handlers.NewVersionHandler(versions, docs)
	ch := handlers.NewCommentHandler(comments)
	co := handlers.NewCollabHandler(collabs)
	fh := handlers.NewFontsHandler(service.NewFontService())
	assetCache, cacheErr := assets.NewCache(cfg.UploadDir + "/../asset-cache")
	iconSets, setsErr := assets.NewIconSetStore(cfg.UploadDir + "/../icon-sets")
	if setsErr == nil {
		iconSets.PreWarm(assets.PopularSets)
	}
	var ah *handlers.AssetsHandler
	if cacheErr == nil && setsErr == nil {
		ah = handlers.NewAssetsHandler(
			assets.NewPixabayClient(cfg.PixabayKey),
			assets.NewIconifyClient(cfg.IconifyURL),
			iconSets,
			assetCache,
			uploads,
		)
	}
	hub := handlers.NewCollabHub()
	parseAccess := func(raw string) (string, error) {
		claims, err := issuer.Parse(raw)
		if err != nil {
			return "", err
		}
		return claims.UserID, nil
	}

	api := r.Group("/api/v1")
	{
		// Public share links — token is the capability, no auth required.
		api.GET("/shared/:token", dh.PublicView)
		// Media bytes are public-by-unguessable-id so shared decks render.
		api.GET("/media/:id", uh.Serve)
		// public like media serving — shared decks must play their videos;
		// safety comes from the host allowlist, not from auth
		api.GET("/assets/stream", ah.Stream)
		// Font catalog is public reference data, proxied server-side.
		api.GET("/fonts", fh.List)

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

			authed.GET("/documents/:id/versions", vh.List)
			authed.POST("/documents/:id/versions", vh.Milestone)
			authed.GET("/documents/:id/versions/:versionId/restore", vh.Restore)
			authed.GET("/documents/:id/comments", ch.List)
			authed.POST("/documents/:id/comments", ch.Add)
			authed.PUT("/documents/:id/comments/:commentId", ch.Resolve)
			authed.DELETE("/documents/:id/comments/:commentId", ch.Delete)
			authed.GET("/brand-kit", bh.Get)
			authed.PUT("/brand-kit", bh.Put)
			if ah != nil {
				authed.GET("/assets/search", ah.Search)
				authed.GET("/assets/icons/search", ah.SearchIcons)
				authed.GET("/assets/icons/svg/:prefix/:name", ah.IconSVG)
				authed.POST("/assets/icons/batch", ah.IconsBatch)
				authed.POST("/assets/acquire", ah.Acquire)
			}
			authed.GET("/documents/shared-with-me", co.SharedWithMe)
			authed.GET("/documents/:id/collaborators", co.List)
			authed.DELETE("/documents/:id/collaborators/:userId", co.Remove)
			authed.POST("/documents/:id/invites", co.CreateInvite)
			authed.POST("/invites/:token/accept", co.AcceptInvite)
			authed.POST("/uploads", uh.Upload)
			authed.GET("/uploads", uh.List)
			authed.DELETE("/uploads/:id", uh.Delete)
		}

		// Websocket collab relay — JWT arrives as a query param because
		// browsers can't set headers on the upgrade request.
		api.GET("/ws/documents/:id", handlers.WsHandler(hub, collabs, parseAccess, userNameOf))
	}
	return r
}
