package config

import (
	"fmt"
	"os"
	"strconv"
	"strings"
	"time"
)


// loadDotEnv reads KEY=VALUE pairs from a .env file in the working
// directory when present. Real environment variables always win, so
// container-injected configuration is never overridden by the file.
func loadDotEnv() {
	data, err := os.ReadFile(".env")
	if err != nil {
		return
	}
	for _, line := range strings.Split(string(data), "\n") {
		line = strings.TrimSpace(line)
		if line == "" || strings.HasPrefix(line, "#") {
			continue
		}
		key, value, ok := strings.Cut(line, "=")
		if !ok {
			continue
		}
		key = strings.TrimSpace(key)
		value = strings.TrimSpace(value)
		value = strings.Trim(value, `"'`)
		if key == "" || os.Getenv(key) != "" {
			continue
		}
		os.Setenv(key, value)
	}
}

// Config carries every runtime knob. Secrets arrive only via the
// environment — nothing sensitive is ever committed to the repository.
type Config struct {
	Port         int
	Env          string
	DBPath       string
	UploadDir    string
	JWTSecret    string
	JWTTTL       time.Duration
	RefreshTTL   time.Duration
	OTPTTL       time.Duration
	OTPMaxTries  int
	OTPPepper    string
	ResendEvery  time.Duration
	SMTPHost     string
	SMTPPort     int
	SMTPUser     string
	SMTPPass     string
	MailFrom     string
	AppURL       string
	AdminEmails  map[string]bool
	AdminEmail   string
	AdminPass    string
	CORSOrigins  []string
	RatePerMin   int
	GoogleID     string
	GoogleSecret string
	GitHubID     string
	GitHubSecret string
	PixabayKey   string
	IconifyURL   string
}

func env(key, fallback string) string {
	if v := os.Getenv(key); v != "" {
		return v
	}
	return fallback
}

func envInt(key string, fallback int) int {
	if v, err := strconv.Atoi(os.Getenv(key)); err == nil {
		return v
	}
	return fallback
}

func envDur(key, fallback string) time.Duration {
	if v, err := time.ParseDuration(os.Getenv(key)); err == nil {
		return v
	}
	d, _ := time.ParseDuration(fallback)
	return d
}

func list(key string) []string {
	v := os.Getenv(key)
	if v == "" {
		return nil
	}
	parts := strings.Split(v, ",")
	for i := range parts {
		parts[i] = strings.ToLower(strings.TrimSpace(parts[i]))
	}
	return parts
}

// Load reads the environment and validates the minimum safe surface.
func Load() (*Config, error) {
	loadDotEnv()
	cfg := &Config{
		Port:         envInt("PORT", 8080),
		Env:          env("APP_ENV", "development"),
		DBPath:       env("DB_PATH", "./data/glybette.db"),
		UploadDir:    env("UPLOAD_DIR", "./data/uploads"),
		JWTSecret:    os.Getenv("JWT_SECRET"),
		JWTTTL:       envDur("JWT_TTL", "15m"),
		RefreshTTL:   envDur("REFRESH_TTL", "720h"),
		OTPTTL:       envDur("OTP_TTL", "10m"),
		OTPMaxTries:  envInt("OTP_MAX_TRIES", 5),
		OTPPepper:    os.Getenv("OTP_PEPPER"),
		ResendEvery:  envDur("OTP_RESEND_EVERY", "60s"),
		SMTPHost:     env("SMTP_HOST", "mail.glybette.com"),
		SMTPPort:     envInt("SMTP_PORT", 587),
		SMTPUser:     env("SMTP_USER", "contact@glybette.com"),
		SMTPPass:     os.Getenv("SMTP_PASS"),
		MailFrom:     env("MAIL_FROM", "Glybette <contact@glybette.com>"),
		AppURL:       strings.TrimRight(env("APP_URL", "http://localhost:5173"), "/"),
		CORSOrigins:  list("CORS_ORIGINS"),
		RatePerMin:   envInt("RATE_PER_MIN", 10),
		GoogleID:     os.Getenv("GOOGLE_CLIENT_ID"),
		GoogleSecret: os.Getenv("GOOGLE_CLIENT_SECRET"),
		GitHubID:     os.Getenv("GITHUB_CLIENT_ID"),
		GitHubSecret: os.Getenv("GITHUB_CLIENT_SECRET"),
		AdminEmail:   strings.ToLower(os.Getenv("ADMIN_EMAIL")),
		AdminPass:    os.Getenv("ADMIN_PASSWORD"),
		PixabayKey:   os.Getenv("PIXABAY_API_KEY"),
		IconifyURL:   os.Getenv("ICONIFY_BASE_URL"),
	}

	admins := list("ADMIN_EMAILS")
	cfg.AdminEmails = make(map[string]bool, len(admins))
	for _, e := range admins {
		cfg.AdminEmails[e] = true
	}

	if len(cfg.CORSOrigins) == 0 {
		cfg.CORSOrigins = []string{"http://localhost:5173", "https://glybette.com"}
	}

	if cfg.Env == "production" {
		if len(cfg.JWTSecret) < 32 {
			return nil, fmt.Errorf("JWT_SECRET must be at least 32 chars in production")
		}
		if cfg.OTPPepper == "" {
			return nil, fmt.Errorf("OTP_PEPPER is required in production")
		}
		if cfg.SMTPPass == "" {
			return nil, fmt.Errorf("SMTP_PASS is required in production")
		}
	}
	if cfg.JWTSecret == "" {
		cfg.JWTSecret = "dev-only-secret-change-me-in-prod"
	}
	return cfg, nil
}

// IsAdmin reports whether an email should receive the admin role.
func (c *Config) IsAdmin(email string) bool {
	return c.AdminEmails[strings.ToLower(email)]
}
