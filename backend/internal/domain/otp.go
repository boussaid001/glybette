package domain

import "time"

// OTPChallenge is a pending one-time-code verification for an email.
// The plaintext code is never stored — only its SHA-256 hash with pepper.
type OTPChallenge struct {
	ID        string
	Email     string
	CodeHash  string
	Purpose   string // "signin"
	Attempts  int
	ExpiresAt time.Time
	CreatedAt time.Time
}
