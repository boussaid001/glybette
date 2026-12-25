package domain

import "time"

// Collaborator roles — ordered by capability.
const (
	RoleViewer = "viewer"
	RoleEditor = "editor"
)

// Collaborator is a user's granted access to someone else's document.
type Collaborator struct {
	DocumentID string
	UserID     string
	Role       string
	UserEmail  string
	UserName   string
	AvatarURL  string
	CreatedAt  time.Time
}

// Invite is a token-based path into a document. Email-targeted invites
// record the address for accountability; link invites leave it empty.
type Invite struct {
	Token      string
	DocumentID string
	Role       string
	Email      string
	CreatedBy  string
	CreatedAt  time.Time
}
