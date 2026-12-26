package service

import (
	"context"
	"errors"
	"regexp"
	"strings"
	"testing"
	"time"

	"glybette.com/backend/internal/config"
	"glybette.com/backend/internal/domain"
	"glybette.com/backend/internal/repository"
	"glybette.com/backend/internal/token"
)

// In-memory adapters for tests.

type memUsers struct{ byEmail map[string]*domain.User }

func newMemUsers() *memUsers { return &memUsers{byEmail: map[string]*domain.User{}} }

func (m *memUsers) ByEmail(_ context.Context, email string) (*domain.User, error) {
	u, ok := m.byEmail[email]
	if !ok {
		return nil, repository.ErrNotFound
	}
	return u, nil
}
func (m *memUsers) ByID(_ context.Context, id string) (*domain.User, error) {
	for _, u := range m.byEmail {
		if u.ID == id {
			return u, nil
		}
	}
	return nil, repository.ErrNotFound
}
func (m *memUsers) Upsert(_ context.Context, u *domain.User) (*domain.User, error) {
	m.byEmail[u.Email] = u
	return u, nil
}
func (m *memUsers) List(_ context.Context, _, _ int) ([]domain.User, error) {
	out := make([]domain.User, 0, len(m.byEmail))
	for _, u := range m.byEmail {
		out = append(out, *u)
	}
	return out, nil
}
func (m *memUsers) Count(context.Context) (int64, error) { return int64(len(m.byEmail)), nil }

type memOTPs struct{ last map[string]*domain.OTPChallenge }

func newMemOTPs() *memOTPs { return &memOTPs{last: map[string]*domain.OTPChallenge{}} }

func (m *memOTPs) Save(_ context.Context, c *domain.OTPChallenge) error {
	m.last[c.Email] = c
	return nil
}
func (m *memOTPs) LatestByEmail(_ context.Context, email string) (*domain.OTPChallenge, error) {
	c, ok := m.last[email]
	if !ok {
		return nil, repository.ErrNotFound
	}
	return c, nil
}
func (m *memOTPs) AddAttempt(_ context.Context, id string) (int, error) {
	for _, c := range m.last {
		if c.ID == id {
			c.Attempts++
			return c.Attempts, nil
		}
	}
	return 0, repository.ErrNotFound
}
func (m *memOTPs) Delete(_ context.Context, id string) error {
	for e, c := range m.last {
		if c.ID == id {
			delete(m.last, e)
		}
	}
	return nil
}
func (m *memOTPs) DeleteExpired(context.Context) (int64, error) { return 0, nil }

type memRefresh struct{ byHash map[string]*domain.RefreshToken }

func newMemRefresh() *memRefresh {
	return &memRefresh{byHash: map[string]*domain.RefreshToken{}}
}
func (m *memRefresh) SaveToken(_ context.Context, t *domain.RefreshToken) error {
	m.byHash[t.TokenHash] = t
	return nil
}
func (m *memRefresh) ValidByHash(_ context.Context, h string) (*domain.RefreshToken, error) {
	t, ok := m.byHash[h]
	if !ok || t.Revoked || time.Now().After(t.ExpiresAt) {
		return nil, repository.ErrNotFound
	}
	return t, nil
}
func (m *memRefresh) Revoke(_ context.Context, id string) error {
	for _, t := range m.byHash {
		if t.ID == id {
			t.Revoked = true
		}
	}
	return nil
}
func (m *memRefresh) DeleteExpiredTokens(context.Context) (int64, error) { return 0, nil }

type fakeMailer struct {
	lastHTML string
	sent     int
}

func (f *fakeMailer) Send(_ context.Context, _, _, html string) error {
	f.sent++
	f.lastHTML = html
	return nil
}

func testService() (*AuthService, *fakeMailer) {
	cfg := &config.Config{
		OTPTTL:      10 * time.Minute,
		OTPMaxTries: 5,
		OTPPepper:   "test-pepper",
		ResendEvery: 60 * time.Second,
		RefreshTTL:  30 * 24 * time.Hour,
		AppURL:      "http://localhost",
		AdminEmails: map[string]bool{"admin@glybette.com": true},
	}
	m := &fakeMailer{}
	svc := NewAuthService(cfg, newMemUsers(), newMemOTPs(), newMemRefresh(), m,
		token.NewJWT("test-secret-test-secret-test-secret", time.Hour))
	return svc, m
}

var codeRe = regexp.MustCompile(`letter-spacing:8px;color:#d7ff3f[^>]*>([\d ]+)</div>`)

func extractCode(t *testing.T, html string) string {
	t.Helper()
	m := codeRe.FindStringSubmatch(html)
	if m == nil {
		t.Fatal("no code block found in email")
	}
	code := strings.ReplaceAll(m[1], " ", "")
	if len(code) != 6 {
		t.Fatalf("expected 6 digits, got %q", code)
	}
	return code
}

func TestOTPRoundTrip(t *testing.T) {
	svc, mailer := testService()
	ctx := context.Background()

	if err := svc.RequestCode(ctx, "Dev@Test.com"); err != nil {
		t.Fatalf("request: %v", err)
	}
	if mailer.sent != 1 {
		t.Fatal("no email sent")
	}
	code := extractCode(t, mailer.lastHTML)

	sess, err := svc.VerifyCode(ctx, "dev@test.com", code)
	if err != nil {
		t.Fatalf("verify: %v", err)
	}
	if sess.AccessToken == "" || sess.RefreshToken == "" ||
		sess.User.Role != domain.RoleUser || sess.User.Email != "dev@test.com" {
		t.Fatalf("bad session: %+v", sess.User)
	}
}

func TestAdminRoleAssigned(t *testing.T) {
	svc, mailer := testService()
	ctx := context.Background()
	_ = svc.RequestCode(ctx, "admin@glybette.com")
	code := extractCode(t, mailer.lastHTML)
	sess, err := svc.VerifyCode(ctx, "admin@glybette.com", code)
	if err != nil {
		t.Fatal(err)
	}
	if sess.User.Role != domain.RoleAdmin {
		t.Fatalf("expected admin, got %s", sess.User.Role)
	}
}

func TestWrongCodeCountsAttempts(t *testing.T) {
	svc, _ := testService()
	ctx := context.Background()
	_ = svc.RequestCode(ctx, "a@b.co")

	for i := 0; i < 5; i++ {
		if _, err := svc.VerifyCode(ctx, "a@b.co", "000000"); err == nil {
			t.Fatal("wrong code accepted")
		}
	}
	if _, err := svc.VerifyCode(ctx, "a@b.co", "000000"); !errors.Is(err, ErrTooManyTries) {
		t.Fatalf("expected ErrTooManyTries, got %v", err)
	}
}

func TestResendCooldown(t *testing.T) {
	svc, _ := testService()
	ctx := context.Background()
	_ = svc.RequestCode(ctx, "a@b.co")
	if err := svc.RequestCode(ctx, "a@b.co"); !errors.Is(err, ErrRateLimited) {
		t.Fatalf("expected cooldown, got %v", err)
	}
}

func TestRefreshRotates(t *testing.T) {
	svc, mailer := testService()
	ctx := context.Background()
	_ = svc.RequestCode(ctx, "a@b.co")
	sess, err := svc.VerifyCode(ctx, "a@b.co", extractCode(t, mailer.lastHTML))
	if err != nil {
		t.Fatal(err)
	}
	next, err := svc.Refresh(ctx, sess.RefreshToken)
	if err != nil {
		t.Fatalf("refresh: %v", err)
	}
	if next.RefreshToken == sess.RefreshToken || next.AccessToken == sess.AccessToken {
		t.Fatal("tokens were not rotated")
	}
	if _, err := svc.Refresh(ctx, sess.RefreshToken); !errors.Is(err, ErrSessionInvalid) {
		t.Fatalf("replayed refresh token accepted: %v", err)
	}
}

func TestPasswordLoginAndSeed(t *testing.T) {
	svc, _ := testService()
	ctx := context.Background()
	svc.cfg.AdminEmail = "boss@glybette.com"
	svc.cfg.AdminPass = "test-only-strong-password-9f8d7c6b"
	if err := svc.SeedAdmin(ctx); err != nil {
		t.Fatalf("seed: %v", err)
	}
	if _, err := svc.PasswordLogin(ctx, "boss@glybette.com", "wrong-password"); !errors.Is(err, ErrBadCredentials) {
		t.Fatalf("bad password accepted: %v", err)
	}
	sess, err := svc.PasswordLogin(ctx, "Boss@Glybette.com", "test-only-strong-password-9f8d7c6b")
	if err != nil {
		t.Fatalf("login: %v", err)
	}
	if sess.User.Role != domain.RoleAdmin {
		t.Fatalf("expected admin, got %s", sess.User.Role)
	}
	svc.Logout(ctx, sess.RefreshToken)
	if _, err := svc.Refresh(ctx, sess.RefreshToken); !errors.Is(err, ErrSessionInvalid) {
		t.Fatalf("revoked refresh token accepted: %v", err)
	}
}
