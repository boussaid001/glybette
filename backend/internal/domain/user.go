package domain

import "time"

// Role is the user's authorization level inside the platform.
type Role string

const (
	RoleUser  Role = "user"
	RoleAdmin Role = "admin"
)

// User is an identity in the system. Authentication is passwordless:
// a user is created the first time an email or OAuth identity is verified.
type User struct {
	ID         string
	Email      string
	Name       string
	Role       Role
	Provider   string // "email", "google", "github"
	ProviderID string // stable external subject when OAuth
	CreatedAt  time.Time
	UpdatedAt  time.Time
}
