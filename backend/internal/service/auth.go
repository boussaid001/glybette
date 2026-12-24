// Package service holds the application's use-cases. AuthService acts as a
// facade over the repository, mailer, token and oauth ports.
package service

import (
	"context"
	"crypto/rand"
	"crypto/sha256"
	"encoding/hex"
	"errors"
	"fmt"
	"math/big"
	"strings"
	"time"

	"glybette.com/backend/internal/config"
	"glybette.com/backend/internal/domain"
	"glybette.com/backend/internal/mail"
	"glybette.com/backend/internal/oauth"
	"glybette.com/backend/internal/repository"
	"glybette.com/backend/internal/token"
)

var (
	ErrRateLimited    = errors.New("too many requests, wait a moment")
	ErrCodeExpired    = errors.New("code expired, request a new one")
	ErrCodeInvalid    = errors.New("invalid code")
	ErrTooManyTries   = errors.New("too many attempts, request a new code")
	ErrMailFailed     = errors.New("could not send the email")
	ErrOAuthNotReady  = errors.New("oauth provider not configured")
	ErrStateMismatch  = errors.New("oauth state mismatch")
	ErrIdentityFailed = errors.New("could not verify identity")
)

type AuthService struct {
	cfg      *config.Config
	users    repository.UserRepository
	otps     repository.OTPRepository
	mailer   mail.Mailer
	issuer   token.Issuer
}

func NewAuthService(
	cfg *config.Config,
	users repository.UserRepository,
	otps repository.OTPRepository,
	mailer mail.Mailer,
	issuer token.Issuer,
) *AuthService {
	return &AuthService{cfg: cfg, users: users, otps: otps, mailer: mailer, issuer: issuer}
}

func newID() string {
	b := make([]byte, 12)
	rand.Read(b)
	return hex.EncodeToString(b)
}

func newCode() (string, error) {
	n, err := rand.Int(rand.Reader, big.NewInt(1000000))
	if err != nil {
		return "", err
	}
	return fmt.Sprintf("%06d", n.Int64()), nil
}

func (s *AuthService) hashCode(code string) string {
	sum := sha256.Sum256([]byte(s.cfg.OTPPepper + ":" + code))
	return hex.EncodeToString(sum[:])
}

// RequestCode creates a challenge and emails it. Rate control: one active
// challenge per email within ResendEvery seconds.
func (s *AuthService) RequestCode(ctx context.Context, email string) error {
	email = strings.ToLower(strings.TrimSpace(email))

	if existing, err := s.otps.LatestByEmail(ctx, email); err == nil {
		if time.Since(existing.CreatedAt) < s.cfg.ResendEvery {
			return ErrRateLimited
		}
		s.otps.Delete(ctx, existing.ID)
	}

	code, err := newCode()
	if err != nil {
		return err
	}

	challenge := &domain.OTPChallenge{
		ID:        newID(),
		Email:     email,
		CodeHash:  s.hashCode(code),
		Purpose:   "signin",
		ExpiresAt: time.Now().Add(s.cfg.OTPTTL),
		CreatedAt: time.Now(),
	}
	if err := s.otps.Save(ctx, challenge); err != nil {
		return err
	}

	if err := s.mailer.Send(ctx, email, "Your Glybette sign-in code",
		mail.OTPEmail(code, s.cfg.AppURL)); err != nil {
		s.otps.Delete(ctx, challenge.ID)
		return ErrMailFailed
	}
	return nil
}

// VerifyCode checks the submitted code and returns (token, user).
func (s *AuthService) VerifyCode(ctx context.Context, email, code string) (string, *domain.User, error) {
	email = strings.ToLower(strings.TrimSpace(email))
	code = strings.TrimSpace(code)

	challenge, err := s.otps.LatestByEmail(ctx, email)
	if err != nil {
		return "", nil, ErrCodeInvalid
	}
	if time.Now().After(challenge.ExpiresAt) {
		s.otps.Delete(ctx, challenge.ID)
		return "", nil, ErrCodeExpired
	}
	if challenge.Attempts >= s.cfg.OTPMaxTries {
		return "", nil, ErrTooManyTries
	}

	if challenge.CodeHash != s.hashCode(code) {
		if _, err := s.otps.AddAttempt(ctx, challenge.ID); err == nil {
			return "", nil, ErrCodeInvalid
		}
		return "", nil, ErrCodeInvalid
	}

	s.otps.Delete(ctx, challenge.ID)

	role := domain.RoleUser
	if s.cfg.IsAdmin(email) {
		role = domain.RoleAdmin
	}
	user, err := s.users.Upsert(ctx, &domain.User{
		ID:       newID(),
		Email:    email,
		Role:     role,
		Provider: "email",
	})
	if err != nil {
		return "", nil, err
	}

	tok, err := s.issuer.Mint(user)
	return tok, user, err
}

// OAuthBegin returns the provider's consent URL and a state nonce.
func (s *AuthService) OAuthBegin(name, callbackURI string) (string, string, error) {
	var id, secret string
	switch name {
	case "google":
		id, secret = s.cfg.GoogleID, s.cfg.GoogleSecret
	case "github":
		id, secret = s.cfg.GitHubID, s.cfg.GitHubSecret
	default:
		return "", "", ErrOAuthNotReady
	}
	if !oauth.Configured(name, id, secret) {
		return "", "", ErrOAuthNotReady
	}
	p, _ := oauth.NewProvider(name, id, secret)
	state, err := oauth.NewState()
	if err != nil {
		return "", "", err
	}
	return p.AuthorizeURL(state, callbackURI), state, nil
}

// OAuthComplete exchanges the callback code and returns (token, user).
func (s *AuthService) OAuthComplete(ctx context.Context, name, code, callbackURI string) (string, *domain.User, error) {
	var id, secret string
	switch name {
	case "google":
		id, secret = s.cfg.GoogleID, s.cfg.GoogleSecret
	case "github":
		id, secret = s.cfg.GitHubID, s.cfg.GitHubSecret
	default:
		return "", nil, ErrOAuthNotReady
	}
	p, err := oauth.NewProvider(name, id, secret)
	if err != nil {
		return "", nil, ErrOAuthNotReady
	}

	profile, err := p.Exchange(ctx, code, callbackURI)
	if err != nil {
		return "", nil, ErrIdentityFailed
	}

	email := strings.ToLower(profile.Email)
	role := domain.RoleUser
	if s.cfg.IsAdmin(email) {
		role = domain.RoleAdmin
	}
	user, err := s.users.Upsert(ctx, &domain.User{
		ID:         newID(),
		Email:      email,
		Name:       profile.Name,
		Role:       role,
		Provider:   name,
		ProviderID: profile.ProviderID,
	})
	if err != nil {
		return "", nil, err
	}

	tok, err := s.issuer.Mint(user)
	return tok, user, err
}

// Me resolves the current user from claims.
func (s *AuthService) Me(ctx context.Context, userID string) (*domain.User, error) {
	return s.users.ByID(ctx, userID)
}

// ListUsers is the admin view over identities.
func (s *AuthService) ListUsers(ctx context.Context, limit, offset int) ([]domain.User, int64, error) {
	if limit <= 0 || limit > 100 {
		limit = 50
	}
	users, err := s.users.List(ctx, limit, offset)
	if err != nil {
		return nil, 0, err
	}
	total, err := s.users.Count(ctx)
	return users, total, err
}
