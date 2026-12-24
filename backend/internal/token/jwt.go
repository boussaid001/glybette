// Package token defines the session-token port and its JWT adapter.
package token

import (
	"crypto/rand"
	"encoding/hex"
	"errors"
	"time"

	"github.com/golang-jwt/jwt/v5"

	"glybette.com/backend/internal/domain"
)

// Issuer mints and verifies session tokens.
type Issuer interface {
	Mint(user *domain.User) (string, error)
	Parse(raw string) (*Claims, error)
}

// Claims is the authenticated identity extracted from a token.
type Claims struct {
	UserID string
	Email  string
	Role   domain.Role
}

type jwtIssuer struct {
	secret []byte
	ttl    time.Duration
}

func NewJWT(secret string, ttl time.Duration) Issuer {
	return &jwtIssuer{secret: []byte(secret), ttl: ttl}
}

type claims struct {
	Email string      `json:"email"`
	Role  domain.Role `json:"role"`
	jwt.RegisteredClaims
}

func (j *jwtIssuer) Mint(user *domain.User) (string, error) {
	now := time.Now()
	jti := make([]byte, 16)
	if _, err := rand.Read(jti); err != nil {
		return "", err
	}
	return jwt.NewWithClaims(jwt.SigningMethodHS256, claims{
		Email: user.Email,
		Role:  user.Role,
		RegisteredClaims: jwt.RegisteredClaims{
			Subject:   user.ID,
			Issuer:    "glybette-api",
			ID:        hex.EncodeToString(jti),
			IssuedAt:  jwt.NewNumericDate(now),
			ExpiresAt: jwt.NewNumericDate(now.Add(j.ttl)),
		},
	}).SignedString(j.secret)
}

func (j *jwtIssuer) Parse(raw string) (*Claims, error) {
	var c claims
	tok, err := jwt.ParseWithClaims(raw, &c, func(t *jwt.Token) (any, error) {
		if t.Method != jwt.SigningMethodHS256 {
			return nil, errors.New("unexpected signing method")
		}
		return j.secret, nil
	})
	if err != nil || !tok.Valid {
		return nil, errors.New("invalid token")
	}
	return &Claims{UserID: c.Subject, Email: c.Email, Role: c.Role}, nil
}
