// Package service holds the application's use-cases. AuthService acts as a
// facade over the repository, mailer, token and oauth ports.
package service

import (
	"log"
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

	"golang.org/x/crypto/bcrypt"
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
	ErrBadCredentials = errors.New("invalid email or password")
	ErrSessionInvalid = errors.New("session expired, sign in again")
)

// rateLimitError carries the cooldown hint so transports can answer
// "resend in Ns" instead of a bare error.
type rateLimitError struct{ retryAfter int }

func (e *rateLimitError) Error() string { return ErrRateLimited.Error() }
func (e *rateLimitError) Unwrap() error { return ErrRateLimited }

// RetryAfter extracts the remaining cooldown seconds from an error chain.
func RetryAfter(err error) int {
	var rl *rateLimitError
	if errors.As(err, &rl) {
		return rl.retryAfter
	}
	return 0
}

// Session is the token pair handed to the browser as HttpOnly cookies.
type Session struct {
	AccessToken  string
	RefreshToken string
	User         *domain.User
}

type AuthService struct {
	cfg       *config.Config
	users     repository.UserRepository
	otps      repository.OTPRepository
	refreshes repository.RefreshRepository
	mailer    mail.Mailer
	issuer    token.Issuer
}

func NewAuthService(
	cfg *config.Config,
	users repository.UserRepository,
	otps repository.OTPRepository,
	refreshes repository.RefreshRepository,
	mailer mail.Mailer,
	issuer token.Issuer,
) *AuthService {
	return &AuthService{cfg: cfg, users: users, otps: otps,
		refreshes: refreshes, mailer: mailer, issuer: issuer}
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
		if wait := time.Until(existing.CreatedAt.Add(s.cfg.ResendEvery)); wait > 0 {
			return &rateLimitError{retryAfter: int(wait.Seconds()) + 1}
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

	subject := fmt.Sprintf("%s is your Glybette sign-in code", code)
	if err := s.mailer.Send(ctx, email, subject,
		mail.OTPEmail(code, email, s.cfg.AppURL)); err != nil {
		log.Printf("otp mail to %s: %v", email, err)
		s.otps.Delete(ctx, challenge.ID)
		return ErrMailFailed
	}
	return nil
}

// VerifyCode checks the submitted code and returns a session pair.
func (s *AuthService) VerifyCode(ctx context.Context, email, code string) (*Session, error) {
	email = strings.ToLower(strings.TrimSpace(email))
	code = strings.TrimSpace(code)

	challenge, err := s.otps.LatestByEmail(ctx, email)
	if err != nil {
		return nil, ErrCodeInvalid
	}
	if time.Now().After(challenge.ExpiresAt) {
		s.otps.Delete(ctx, challenge.ID)
		return nil, ErrCodeExpired
	}
	if challenge.Attempts >= s.cfg.OTPMaxTries {
		return nil, ErrTooManyTries
	}

	if challenge.CodeHash != s.hashCode(code) {
		if _, err := s.otps.AddAttempt(ctx, challenge.ID); err == nil {
			return nil, ErrCodeInvalid
		}
		return nil, ErrCodeInvalid
	}

	s.otps.Delete(ctx, challenge.ID)

	user, err := s.upsertFor(ctx, email, "", "email", "", "")
	if err != nil {
		return nil, err
	}
	return s.issuePair(ctx, user)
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
func (s *AuthService) OAuthComplete(ctx context.Context, name, code, callbackURI string) (*Session, error) {
	var id, secret string
	switch name {
	case "google":
		id, secret = s.cfg.GoogleID, s.cfg.GoogleSecret
	case "github":
		id, secret = s.cfg.GitHubID, s.cfg.GitHubSecret
	default:
		return nil, ErrOAuthNotReady
	}
	p, err := oauth.NewProvider(name, id, secret)
	if err != nil {
		return nil, ErrOAuthNotReady
	}

	profile, err := p.Exchange(ctx, code, callbackURI)
	if err != nil {
		return nil, ErrIdentityFailed
	}

	user, err := s.upsertFor(ctx, profile.Email, profile.Name, name, profile.ProviderID, profile.AvatarURL)
	if err != nil {
		return nil, err
	}
	return s.issuePair(ctx, user)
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

// upsertFor creates or refreshes the user for any sign-in path.
func (s *AuthService) upsertFor(ctx context.Context, email, name, provider, providerID, avatarURL string) (*domain.User, error) {
	email = strings.ToLower(email)
	role := domain.RoleUser
	if s.cfg.IsAdmin(email) {
		role = domain.RoleAdmin
	}
	return s.users.Upsert(ctx, &domain.User{
		ID:         newID(),
		Email:      email,
		Name:       name,
		Role:       role,
		Provider:   provider,
		ProviderID: providerID,
		AvatarURL:  avatarURL,
	})
}

// issuePair mints the access JWT and persists a fresh refresh token. The raw
// token only ever leaves this function inside an HttpOnly cookie; the database
// holds its SHA-256 so a leak cannot replay sessions.
func (s *AuthService) issuePair(ctx context.Context, user *domain.User) (*Session, error) {
	access, err := s.issuer.Mint(user)
	if err != nil {
		return nil, err
	}
	raw := make([]byte, 32)
	if _, err := rand.Read(raw); err != nil {
		return nil, err
	}
	refresh := hex.EncodeToString(raw)
	sum := sha256.Sum256([]byte(refresh))
	if err := s.refreshes.SaveToken(ctx, &domain.RefreshToken{
		ID:        newID(),
		UserID:    user.ID,
		TokenHash: hex.EncodeToString(sum[:]),
		ExpiresAt: time.Now().Add(s.cfg.RefreshTTL),
		CreatedAt: time.Now(),
	}); err != nil {
		return nil, err
	}
	return &Session{AccessToken: access, RefreshToken: refresh, User: user}, nil
}

// PasswordLogin authenticates the seeded credential users (admin).
func (s *AuthService) PasswordLogin(ctx context.Context, email, password string) (*Session, error) {
	email = strings.ToLower(strings.TrimSpace(email))
	user, err := s.users.ByEmail(ctx, email)
	if err != nil || user.PasswordHash == "" ||
		bcrypt.CompareHashAndPassword([]byte(user.PasswordHash), []byte(password)) != nil {
		return nil, ErrBadCredentials
	}
	return s.issuePair(ctx, user)
}

// Refresh rotates the pair: the presented refresh token is revoked and a new
// pair is issued, so each refresh cookie is single-use.
func (s *AuthService) Refresh(ctx context.Context, raw string) (*Session, error) {
	if raw == "" {
		return nil, ErrSessionInvalid
	}
	sum := sha256.Sum256([]byte(raw))
	stored, err := s.refreshes.ValidByHash(ctx, hex.EncodeToString(sum[:]))
	if err != nil {
		return nil, ErrSessionInvalid
	}
	user, err := s.users.ByID(ctx, stored.UserID)
	if err != nil {
		return nil, ErrSessionInvalid
	}
	s.refreshes.Revoke(ctx, stored.ID)
	return s.issuePair(ctx, user)
}

// Logout revokes the refresh token; the short-lived access token expires alone.
func (s *AuthService) Logout(ctx context.Context, raw string) {
	if raw == "" {
		return
	}
	sum := sha256.Sum256([]byte(raw))
	if stored, err := s.refreshes.ValidByHash(ctx, hex.EncodeToString(sum[:])); err == nil {
		s.refreshes.Revoke(ctx, stored.ID)
	}
}

// SeedAdmin provisions the credential admin from ADMIN_EMAIL/ADMIN_PASSWORD on
// every boot; Upsert makes it idempotent.
func (s *AuthService) SeedAdmin(ctx context.Context) error {
	if s.cfg.AdminEmail == "" || s.cfg.AdminPass == "" {
		return nil
	}
	if len(s.cfg.AdminPass) < 12 {
		return errors.New("ADMIN_PASSWORD must be at least 12 characters")
	}
	// the legacy documented default leaked with the public repository — it
	// must be treated as compromised regardless of length, so refuse it
	if s.cfg.AdminPass == "admin123456789" {
		return errors.New("ADMIN_PASSWORD is the compromised documented default — rotate it before booting")
	}
	hash, err := bcrypt.GenerateFromPassword([]byte(s.cfg.AdminPass), bcrypt.DefaultCost)
	if err != nil {
		return err
	}
	_, err = s.users.Upsert(ctx, &domain.User{
		ID:           newID(),
		Email:        s.cfg.AdminEmail,
		Name:         "Admin",
		Role:         domain.RoleAdmin,
		Provider:     "password",
		PasswordHash: string(hash),
	})
	return err
}

// SweepExpired drops dead refresh rows; meant for a periodic janitor.
func (s *AuthService) SweepExpired(ctx context.Context) error {
	_, err := s.refreshes.DeleteExpiredTokens(ctx)
	return err
}
