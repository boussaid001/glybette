// Command api is the entrypoint: loads config, builds adapters, wires the
// modular monolith and serves until signal.
package main

import (
	"context"
	"fmt"
	"log"
	"net/http"
	"os"
	"os/signal"
	"syscall"
	"time"

	"glybette.com/backend/internal/config"
	"glybette.com/backend/internal/mail"
	"glybette.com/backend/internal/repository/sqlite"
	"glybette.com/backend/internal/service"
	"glybette.com/backend/internal/token"
	transporthttp "glybette.com/backend/internal/transport/http"
)

func main() {
	cfg, err := config.Load()
	if err != nil {
		log.Fatalf("config: %v", err)
	}

	store, err := sqlite.Open(cfg.DBPath)
	if err != nil {
		log.Fatalf("sqlite: %v", err)
	}
	defer store.Close()

	var mailer mail.Mailer
	if cfg.SMTPPass != "" {
		mailer = mail.NewSMTP(cfg.SMTPHost, cfg.SMTPPort, cfg.SMTPUser, cfg.SMTPPass, cfg.MailFrom)
	} else {
		log.Print("no SMTP credentials: outbound mail is logged, not sent")
		mailer = mail.NewLog()
	}
	issuer := token.NewJWT(cfg.JWTSecret, cfg.JWTTTL)
	auth := service.NewAuthService(cfg, store, store, store, mailer, issuer)

	// refresh rows are write-only without sweeping — expired tokens would
	// accumulate forever. hourly janitor, small and silent
	go func() {
		ticker := time.NewTicker(time.Hour)
		defer ticker.Stop()
		for range ticker.C {
			ctx, cancel := context.WithTimeout(context.Background(), 10*time.Second)
			_ = auth.SweepExpired(ctx)
			cancel()
		}
	}()
	docs := service.NewDocumentService(store)
	brandKits := service.NewBrandKitService(store)
	versions := service.NewVersionService(store, store)
	comments := service.NewCommentService(store, store)
	uploads, err := service.NewUploadService(store, cfg.UploadDir)
	if err != nil {
		log.Fatalf("uploads: %v", err)
	}
	collabs := service.NewCollabService(store, store, store, mailer, cfg.AppURL)
	// Document access now honors collaborator roles, not just ownership.
	docs.AccessOf = func(ctx context.Context, docID, userID string) string {
		access, err := collabs.Access(ctx, docID, userID)
		if err != nil || access == "owner" {
			return ""
		}
		return access
	}
	comments.AccessOf = docs.AccessOf
	versions.AccessOf = docs.AccessOf
	userNameOf := func(userID string) (string, string) {
		u, err := store.ByID(context.Background(), userID)
		if err != nil || u == nil {
			return "", ""
		}
		name := u.Name
		if name == "" {
			name = u.Email
		}
		return name, u.AvatarURL
	}

	// Seed the credential admin from env before serving traffic.
	if err := auth.SeedAdmin(context.Background()); err != nil {
		log.Fatalf("admin seed: %v", err)
	}

	srv := &http.Server{
		Addr:              fmt.Sprintf(":%d", cfg.Port),
		Handler:           transporthttp.NewRouter(cfg, auth, docs, uploads, brandKits, versions, comments, collabs, userNameOf, issuer),
		ReadHeaderTimeout: 5 * time.Second,
		ReadTimeout:       10 * time.Second,
		// Must outlive the slowest handler — SMTP send deadlines total ~35s.
		WriteTimeout:      45 * time.Second,
		IdleTimeout:       60 * time.Second,
	}

	go func() {
		log.Printf("glybette api listening on :%d (%s)", cfg.Port, cfg.Env)
		if err := srv.ListenAndServe(); err != nil && err != http.ErrServerClosed {
			log.Fatalf("serve: %v", err)
		}
	}()

	quit := make(chan os.Signal, 1)
	signal.Notify(quit, syscall.SIGINT, syscall.SIGTERM)
	<-quit

	ctx, cancel := context.WithTimeout(context.Background(), 10*time.Second)
	defer cancel()
	if err := srv.Shutdown(ctx); err != nil {
		log.Fatalf("shutdown: %v", err)
	}
}
