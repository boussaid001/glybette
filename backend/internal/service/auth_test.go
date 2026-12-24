package service

import (
	"context"
	"errors"
	"regexp"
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
		AppURL:      "http://localhost",
		AdminEmails: map[string]bool{"admin@glybette.com": true},
	}
	m := &fakeMailer{}
	svc := NewAuthService(cfg, newMemUsers(), newMemOTPs(), m,
		token.NewJWT("test-secret-test-secret-test-secret", time.Hour))
	return svc, m
}

var codeRe = regexp.MustCompile(`>(\d)</td><td`)

func extractCode(t *testing.T, html string) string {
	t.Helper()
	m := codeRe.FindAllStringSubmatch(html, -1)
	if len(m) != 6 {
		t.Fatalf("expected 6 digits in email, got %d", len(m))
	}
	code := ""
	for _, d := range m {
		code += d[1]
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

	tok, user, err := svc.VerifyCode(ctx, "dev@test.com", code)
	if err != nil {
		t.Fatalf("verify: %v", err)
	}
	if tok == "" || user.Role != domain.RoleUser || user.Email != "dev@test.com" {
		t.Fatalf("bad session: %+v", user)
	}
}

func TestAdminRoleAssigned(t *testing.T) {
	svc, mailer := testService()
	ctx := context.Background()
	_ = svc.RequestCode(ctx, "admin@glybette.com")
	code := extractCode(t, mailer.lastHTML)
	_, user, err := svc.VerifyCode(ctx, "admin@glybette.com", code)
	if err != nil {
		t.Fatal(err)
	}
	if user.Role != domain.RoleAdmin {
		t.Fatalf("expected admin, got %s", user.Role)
	}
}

func TestWrongCodeCountsAttempts(t *testing.T) {
	svc, _ := testService()
	ctx := context.Background()
	_ = svc.RequestCode(ctx, "a@b.co")

	for i := 0; i < 5; i++ {
		if _, _, err := svc.VerifyCode(ctx, "a@b.co", "000000"); err == nil {
			t.Fatal("wrong code accepted")
		}
	}
	if _, _, err := svc.VerifyCode(ctx, "a@b.co", "000000"); !errors.Is(err, ErrTooManyTries) {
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
