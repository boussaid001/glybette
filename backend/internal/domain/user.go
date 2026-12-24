package domain

import "time"

// Role is the user's authorization level inside the platform.
type Role string

const (
	RoleUser  Role = "user"
	RoleAdmin Role = "admin"
)

// User is an identity in the system. Most users are passwordless (email OTP
// or OAuth); seeded accounts may carry a bcrypt PasswordHash instead.
type User struct {
	ID           string
	Email        string
	Name         string
	Role         Role
	Provider     string // "email", "password", "google", "github"
	ProviderID   string // stable external subject when OAuth
	PasswordHash string // bcrypt — empty for passwordless identities
	AvatarURL    string // provider profile picture — empty otherwise
	CreatedAt    time.Time
	UpdatedAt    time.Time
}

// RefreshToken is a long-lived session credential. The plaintext token is a
// random 256-bit value kept only in an HttpOnly cookie; the database stores
// its SHA-256 hash so a leaked dump cannot be replayed.
type RefreshToken struct {
	ID        string
	UserID    string
	TokenHash string
	Revoked   bool
	ExpiresAt time.Time
	CreatedAt time.Time
}
