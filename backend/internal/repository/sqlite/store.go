// Package sqlite adapts the repository ports onto an embedded SQLite
// database via the pure-Go modernc.org/sqlite driver (no CGO).
package sqlite

import (
	"encoding/json"
	"context"
	"database/sql"
	"errors"
	"fmt"
	"strings"
	"time"

	_ "modernc.org/sqlite"

	"glybette.com/backend/internal/domain"
	"glybette.com/backend/internal/repository"
)

// Store implements both repository ports on one connection pool.
type Store struct {
	db *sql.DB
}

func Open(path string) (*Store, error) {
	dsn := fmt.Sprintf(
		"file:%s?_pragma=busy_timeout(5000)&_pragma=journal_mode(WAL)&_pragma=foreign_keys(1)",
		path,
	)
	db, err := sql.Open("sqlite", dsn)
	if err != nil {
		return nil, err
	}
	// SQLite is single-writer; one conn avoids SQLITE_BUSY on bursts.
	db.SetMaxOpenConns(1)
	if err := migrate(db); err != nil {
		db.Close()
		return nil, err
	}
	return &Store{db: db}, nil
}

func migrate(db *sql.DB) error {
	_, err := db.Exec(`
CREATE TABLE IF NOT EXISTS users (
  id          TEXT PRIMARY KEY,
  email       TEXT NOT NULL UNIQUE,
  name        TEXT NOT NULL DEFAULT '',
  role        TEXT NOT NULL DEFAULT 'user',
  provider    TEXT NOT NULL DEFAULT 'email',
  provider_id TEXT NOT NULL DEFAULT '',
  created_at  TEXT NOT NULL,
  updated_at  TEXT NOT NULL
);
CREATE INDEX IF NOT EXISTS idx_users_provider ON users(provider, provider_id);

CREATE TABLE IF NOT EXISTS otp_challenges (
  id         TEXT PRIMARY KEY,
  email      TEXT NOT NULL,
  code_hash  TEXT NOT NULL,
  purpose    TEXT NOT NULL,
  attempts   INTEGER NOT NULL DEFAULT 0,
  expires_at TEXT NOT NULL,
  created_at TEXT NOT NULL
);
CREATE INDEX IF NOT EXISTS idx_otp_email ON otp_challenges(email, created_at);

CREATE TABLE IF NOT EXISTS refresh_tokens (
  id         TEXT PRIMARY KEY,
  user_id    TEXT NOT NULL REFERENCES users(id),
  token_hash TEXT NOT NULL UNIQUE,
  revoked    INTEGER NOT NULL DEFAULT 0,
  revoked_at TEXT NOT NULL DEFAULT '',
  expires_at TEXT NOT NULL,
  created_at TEXT NOT NULL
);
CREATE INDEX IF NOT EXISTS idx_refresh_user ON refresh_tokens(user_id);

CREATE TABLE IF NOT EXISTS documents (
  id         TEXT PRIMARY KEY,
  owner_id   TEXT NOT NULL REFERENCES users(id),
  title      TEXT NOT NULL DEFAULT '',
  type       TEXT NOT NULL DEFAULT 'presentation',
  width      INTEGER NOT NULL DEFAULT 1920,
  height     INTEGER NOT NULL DEFAULT 1080,
  data       TEXT NOT NULL DEFAULT '{}',
  created_at TEXT NOT NULL,
  updated_at TEXT NOT NULL
);
CREATE INDEX IF NOT EXISTS idx_documents_owner ON documents(owner_id, updated_at);

CREATE TABLE IF NOT EXISTS uploads (
  id         TEXT PRIMARY KEY,
  owner_id   TEXT NOT NULL REFERENCES users(id),
  filename   TEXT NOT NULL DEFAULT '',
  mime       TEXT NOT NULL DEFAULT '',
  size       INTEGER NOT NULL DEFAULT 0,
  created_at TEXT NOT NULL
);
CREATE INDEX IF NOT EXISTS idx_uploads_owner ON uploads(owner_id, created_at);

CREATE TABLE IF NOT EXISTS document_versions (
  id          TEXT PRIMARY KEY,
  document_id TEXT NOT NULL REFERENCES documents(id),
  data        TEXT NOT NULL DEFAULT '',
  label       TEXT NOT NULL DEFAULT '',
  created_at  TEXT NOT NULL
);
CREATE INDEX IF NOT EXISTS idx_versions_doc ON document_versions(document_id, created_at);

CREATE TABLE IF NOT EXISTS comments (
  id          TEXT PRIMARY KEY,
  document_id TEXT NOT NULL REFERENCES documents(id),
  page_id     TEXT NOT NULL DEFAULT '',
  author_id   TEXT NOT NULL REFERENCES users(id),
  body        TEXT NOT NULL DEFAULT '',
  x           REAL NOT NULL DEFAULT 0,
  y           REAL NOT NULL DEFAULT 0,
  resolved    INTEGER NOT NULL DEFAULT 0,
  created_at  TEXT NOT NULL
);
CREATE INDEX IF NOT EXISTS idx_comments_doc ON comments(document_id, resolved, created_at);

CREATE TABLE IF NOT EXISTS collaborators (
  document_id TEXT NOT NULL REFERENCES documents(id),
  user_id     TEXT NOT NULL REFERENCES users(id),
  role        TEXT NOT NULL DEFAULT 'viewer',
  created_at  TEXT NOT NULL,
  PRIMARY KEY (document_id, user_id)
);
CREATE INDEX IF NOT EXISTS idx_collab_user ON collaborators(user_id);

CREATE TABLE IF NOT EXISTS invites (
  token       TEXT PRIMARY KEY,
  document_id TEXT NOT NULL REFERENCES documents(id),
  role        TEXT NOT NULL DEFAULT 'viewer',
  email       TEXT NOT NULL DEFAULT '',
  created_by  TEXT NOT NULL DEFAULT '',
  created_at  TEXT NOT NULL
);

CREATE TABLE IF NOT EXISTS brand_kits (
  user_id      TEXT PRIMARY KEY REFERENCES users(id),
  colors       TEXT NOT NULL DEFAULT '[]',
  display_font TEXT NOT NULL DEFAULT '',
  body_font    TEXT NOT NULL DEFAULT '',
  logo_ids     TEXT NOT NULL DEFAULT '[]',
  updated_at   TEXT NOT NULL
);
`)
	if err != nil {
		return err
	}
	// Columns added after the first schema — tolerate "duplicate column" so
	// the migrations are idempotent.
	for _, col := range []string{
		`ALTER TABLE users ADD COLUMN password_hash TEXT NOT NULL DEFAULT ''`,
		`ALTER TABLE users ADD COLUMN avatar_url TEXT NOT NULL DEFAULT ''`,
		`ALTER TABLE documents ADD COLUMN share_token TEXT NOT NULL DEFAULT ''`,
		`ALTER TABLE refresh_tokens ADD COLUMN revoked_at TEXT NOT NULL DEFAULT ''`,
	} {
		if _, err = db.Exec(col); err != nil &&
			!strings.Contains(err.Error(), "duplicate column") {
			return err
		}
	}
	return nil
}

func (s *Store) Close() error { return s.db.Close() }

const rfc = "2006-01-02T15:04:05.999999999Z07:00"

func scanUser(row *sql.Row) (*domain.User, error) {
	var u domain.User
	var created, updated string
	err := row.Scan(&u.ID, &u.Email, &u.Name, &u.Role, &u.Provider,
		&u.ProviderID, &u.PasswordHash, &u.AvatarURL, &created, &updated)
	if errors.Is(err, sql.ErrNoRows) {
		return nil, repository.ErrNotFound
	}
	if err != nil {
		return nil, err
	}
	u.CreatedAt, _ = time.Parse(rfc, created)
	u.UpdatedAt, _ = time.Parse(rfc, updated)
	return &u, nil
}

func (s *Store) ByEmail(ctx context.Context, email string) (*domain.User, error) {
	return scanUser(s.db.QueryRowContext(ctx,
		`SELECT id,email,name,role,provider,provider_id,password_hash,avatar_url,created_at,updated_at
		 FROM users WHERE email = ?`, email))
}

func (s *Store) ByID(ctx context.Context, id string) (*domain.User, error) {
	return scanUser(s.db.QueryRowContext(ctx,
		`SELECT id,email,name,role,provider,provider_id,password_hash,avatar_url,created_at,updated_at
		 FROM users WHERE id = ?`, id))
}

// Upsert creates the user or refreshes provider identity on conflict.
func (s *Store) Upsert(ctx context.Context, u *domain.User) (*domain.User, error) {
	now := time.Now().UTC().Format(rfc)
	_, err := s.db.ExecContext(ctx, `
INSERT INTO users (id,email,name,role,provider,provider_id,password_hash,avatar_url,created_at,updated_at)
VALUES (?,?,?,?,?,?,?,?,?,?)
ON CONFLICT(email) DO UPDATE SET
  name = CASE WHEN excluded.name != '' THEN excluded.name ELSE users.name END,
  role = excluded.role,
  provider = excluded.provider,
  provider_id = CASE WHEN excluded.provider_id != '' THEN excluded.provider_id ELSE users.provider_id END,
  password_hash = CASE WHEN excluded.password_hash != '' THEN excluded.password_hash ELSE users.password_hash END,
  avatar_url = CASE WHEN excluded.avatar_url != '' THEN excluded.avatar_url ELSE users.avatar_url END,
  updated_at = excluded.updated_at`,
		u.ID, u.Email, u.Name, string(u.Role), u.Provider, u.ProviderID,
		u.PasswordHash, u.AvatarURL, now, now)
	if err != nil {
		return nil, err
	}
	return s.ByEmail(ctx, u.Email)
}

func (s *Store) List(ctx context.Context, limit, offset int) ([]domain.User, error) {
	rows, err := s.db.QueryContext(ctx,
		`SELECT id,email,name,role,provider,provider_id,password_hash,avatar_url,created_at,updated_at
		 FROM users ORDER BY created_at DESC LIMIT ? OFFSET ?`, limit, offset)
	if err != nil {
		return nil, err
	}
	defer rows.Close()

	var out []domain.User
	for rows.Next() {
		var u domain.User
		var created, updated string
		if err := rows.Scan(&u.ID, &u.Email, &u.Name, &u.Role, &u.Provider,
			&u.ProviderID, &u.PasswordHash, &u.AvatarURL, &created, &updated); err != nil {
			return nil, err
		}
		u.CreatedAt, _ = time.Parse(rfc, created)
		u.UpdatedAt, _ = time.Parse(rfc, updated)
		out = append(out, u)
	}
	return out, rows.Err()
}

func (s *Store) Count(ctx context.Context) (int64, error) {
	var n int64
	return n, s.db.QueryRowContext(ctx, `SELECT COUNT(*) FROM users`).Scan(&n)
}

func (s *Store) Save(ctx context.Context, c *domain.OTPChallenge) error {
	_, err := s.db.ExecContext(ctx, `
INSERT INTO otp_challenges (id,email,code_hash,purpose,attempts,expires_at,created_at)
VALUES (?,?,?,?,?,?,?)`,
		c.ID, c.Email, c.CodeHash, c.Purpose, c.Attempts,
		c.ExpiresAt.UTC().Format(rfc), c.CreatedAt.UTC().Format(rfc))
	return err
}

func (s *Store) LatestByEmail(ctx context.Context, email string) (*domain.OTPChallenge, error) {
	var c domain.OTPChallenge
	var expires, created string
	err := s.db.QueryRowContext(ctx, `
SELECT id,email,code_hash,purpose,attempts,expires_at,created_at
FROM otp_challenges WHERE email = ?
ORDER BY created_at DESC LIMIT 1`, email).
		Scan(&c.ID, &c.Email, &c.CodeHash, &c.Purpose, &c.Attempts, &expires, &created)
	if errors.Is(err, sql.ErrNoRows) {
		return nil, repository.ErrNotFound
	}
	if err != nil {
		return nil, err
	}
	c.ExpiresAt, _ = time.Parse(rfc, expires)
	c.CreatedAt, _ = time.Parse(rfc, created)
	return &c, nil
}

func (s *Store) AddAttempt(ctx context.Context, id string) (int, error) {
	res, err := s.db.ExecContext(ctx,
		`UPDATE otp_challenges SET attempts = attempts + 1 WHERE id = ?`, id)
	if err != nil {
		return 0, err
	}
	if n, _ := res.RowsAffected(); n == 0 {
		return 0, repository.ErrNotFound
	}
	var attempts int
	err = s.db.QueryRowContext(ctx,
		`SELECT attempts FROM otp_challenges WHERE id = ?`, id).Scan(&attempts)
	return attempts, err
}

func (s *Store) Delete(ctx context.Context, id string) error {
	_, err := s.db.ExecContext(ctx, `DELETE FROM otp_challenges WHERE id = ?`, id)
	return err
}

func (s *Store) DeleteExpired(ctx context.Context) (int64, error) {
	res, err := s.db.ExecContext(ctx,
		`DELETE FROM otp_challenges WHERE expires_at < ?`,
		time.Now().UTC().Format(rfc))
	if err != nil {
		return 0, err
	}
	return res.RowsAffected()
}

// --- refresh tokens ---

func (s *Store) SaveToken(ctx context.Context, t *domain.RefreshToken) error {
	_, err := s.db.ExecContext(ctx, `
INSERT INTO refresh_tokens (id,user_id,token_hash,revoked,expires_at,created_at)
VALUES (?,?,?,?,?,?)`,
		t.ID, t.UserID, t.TokenHash, t.Revoked,
		t.ExpiresAt.UTC().Format(rfc), t.CreatedAt.UTC().Format(rfc))
	return err
}

func (s *Store) ValidByHash(ctx context.Context, tokenHash string) (*domain.RefreshToken, error) {
	var t domain.RefreshToken
	var expires, created string
	// rotation leeway: a token revoked within the last 45s is still honored
	// once more — beyond the window reuse is treated as theft and rejected
	grace := time.Now().UTC().Add(-45 * time.Second).Format(rfc)
	err := s.db.QueryRowContext(ctx, `
SELECT id,user_id,token_hash,revoked,expires_at,created_at
FROM refresh_tokens WHERE token_hash = ? AND expires_at > ?
  AND (revoked = 0 OR (revoked_at != '' AND revoked_at > ?))`,
		tokenHash, time.Now().UTC().Format(rfc), grace).
		Scan(&t.ID, &t.UserID, &t.TokenHash, &t.Revoked, &expires, &created)
	if errors.Is(err, sql.ErrNoRows) {
		return nil, repository.ErrNotFound
	}
	if err != nil {
		return nil, err
	}
	t.ExpiresAt, _ = time.Parse(rfc, expires)
	t.CreatedAt, _ = time.Parse(rfc, created)
	return &t, nil
}

func (s *Store) Revoke(ctx context.Context, id string) error {
	_, err := s.db.ExecContext(ctx,
		`UPDATE refresh_tokens SET revoked = 1, revoked_at = ? WHERE id = ?`,
		time.Now().UTC().Format(rfc), id)
	return err
}

func (s *Store) DeleteExpiredTokens(ctx context.Context) (int64, error) {
	res, err := s.db.ExecContext(ctx,
		`DELETE FROM refresh_tokens WHERE expires_at < ? OR revoked = 1`,
		time.Now().UTC().Format(rfc))
	if err != nil {
		return 0, err
	}
	return res.RowsAffected()
}

// --- documents ---

func scanDocument(row *sql.Row) (*domain.Document, error) {
	var d domain.Document
	var created, updated string
	err := row.Scan(&d.ID, &d.OwnerID, &d.Title, &d.Type,
		&d.Width, &d.Height, &d.Data, &d.ShareToken, &created, &updated)
	if errors.Is(err, sql.ErrNoRows) {
		return nil, repository.ErrNotFound
	}
	if err != nil {
		return nil, err
	}
	d.CreatedAt, _ = time.Parse(rfc, created)
	d.UpdatedAt, _ = time.Parse(rfc, updated)
	return &d, nil
}

func (s *Store) CreateDocument(ctx context.Context, d *domain.Document) error {
	now := time.Now().UTC().Format(rfc)
	d.CreatedAt, _ = time.Parse(rfc, now)
	d.UpdatedAt, _ = time.Parse(rfc, now)
	_, err := s.db.ExecContext(ctx, `
INSERT INTO documents (id,owner_id,title,type,width,height,data,created_at,updated_at)
VALUES (?,?,?,?,?,?,?,?,?)`,
		d.ID, d.OwnerID, d.Title, d.Type, d.Width, d.Height, d.Data, now, now)
	return err
}

func (s *Store) DocumentByID(ctx context.Context, id string) (*domain.Document, error) {
	return scanDocument(s.db.QueryRowContext(ctx,
		`SELECT id,owner_id,title,type,width,height,data,share_token,created_at,updated_at
		 FROM documents WHERE id = ?`, id))
}

func (s *Store) DocumentsByOwner(ctx context.Context, ownerID string, limit, offset int) ([]domain.Document, error) {
	rows, err := s.db.QueryContext(ctx,
		`SELECT id,owner_id,title,type,width,height,data,share_token,created_at,updated_at
		 FROM documents WHERE owner_id = ? ORDER BY updated_at DESC LIMIT ? OFFSET ?`,
		ownerID, limit, offset)
	if err != nil {
		return nil, err
	}
	defer rows.Close()

	var out []domain.Document
	for rows.Next() {
		var d domain.Document
		var created, updated string
		if err := rows.Scan(&d.ID, &d.OwnerID, &d.Title, &d.Type,
			&d.Width, &d.Height, &d.Data, &d.ShareToken, &created, &updated); err != nil {
			return nil, err
		}
		d.CreatedAt, _ = time.Parse(rfc, created)
		d.UpdatedAt, _ = time.Parse(rfc, updated)
		out = append(out, d)
	}
	return out, rows.Err()
}

func (s *Store) UpdateDocument(ctx context.Context, d *domain.Document) error {
	now := time.Now().UTC().Format(rfc)
	d.UpdatedAt, _ = time.Parse(rfc, now)
	res, err := s.db.ExecContext(ctx, `
UPDATE documents SET title = ?, data = ?, updated_at = ? WHERE id = ?`,
		d.Title, d.Data, now, d.ID)
	if err != nil {
		return err
	}
	if n, _ := res.RowsAffected(); n == 0 {
		return repository.ErrNotFound
	}
	return nil
}

func (s *Store) DeleteDocument(ctx context.Context, id string) error {
	res, err := s.db.ExecContext(ctx, `DELETE FROM documents WHERE id = ?`, id)
	if err != nil {
		return err
	}
	if n, _ := res.RowsAffected(); n == 0 {
		return repository.ErrNotFound
	}
	return nil
}

func (s *Store) DocumentByShareToken(ctx context.Context, token string) (*domain.Document, error) {
	return scanDocument(s.db.QueryRowContext(ctx,
		`SELECT id,owner_id,title,type,width,height,data,share_token,created_at,updated_at
		 FROM documents WHERE share_token = ? AND share_token != ''`, token))
}

func (s *Store) SetShareToken(ctx context.Context, id, token string) error {
	res, err := s.db.ExecContext(ctx,
		`UPDATE documents SET share_token = ? WHERE id = ?`, token, id)
	if err != nil {
		return err
	}
	if n, _ := res.RowsAffected(); n == 0 {
		return repository.ErrNotFound
	}
	return nil
}

// --- uploads ---

func (s *Store) CreateUpload(ctx context.Context, u *domain.Upload) error {
	now := time.Now().UTC().Format(rfc)
	u.CreatedAt, _ = time.Parse(rfc, now)
	_, err := s.db.ExecContext(ctx, `
INSERT INTO uploads (id,owner_id,filename,mime,size,created_at) VALUES (?,?,?,?,?,?)`,
		u.ID, u.OwnerID, u.Filename, u.Mime, u.Size, now)
	return err
}

func scanUpload(row *sql.Row) (*domain.Upload, error) {
	var u domain.Upload
	var created string
	err := row.Scan(&u.ID, &u.OwnerID, &u.Filename, &u.Mime, &u.Size, &created)
	if errors.Is(err, sql.ErrNoRows) {
		return nil, repository.ErrNotFound
	}
	if err != nil {
		return nil, err
	}
	u.CreatedAt, _ = time.Parse(rfc, created)
	return &u, nil
}

func (s *Store) UploadByID(ctx context.Context, id string) (*domain.Upload, error) {
	return scanUpload(s.db.QueryRowContext(ctx,
		`SELECT id,owner_id,filename,mime,size,created_at FROM uploads WHERE id = ?`, id))
}

func (s *Store) UploadsByOwner(ctx context.Context, ownerID string, limit int) ([]domain.Upload, error) {
	rows, err := s.db.QueryContext(ctx,
		`SELECT id,owner_id,filename,mime,size,created_at FROM uploads
		 WHERE owner_id = ? ORDER BY created_at DESC LIMIT ?`, ownerID, limit)
	if err != nil {
		return nil, err
	}
	defer rows.Close()
	var out []domain.Upload
	for rows.Next() {
		var u domain.Upload
		var created string
		if err := rows.Scan(&u.ID, &u.OwnerID, &u.Filename, &u.Mime, &u.Size, &created); err != nil {
			return nil, err
		}
		u.CreatedAt, _ = time.Parse(rfc, created)
		out = append(out, u)
	}
	return out, rows.Err()
}

func (s *Store) DeleteUpload(ctx context.Context, id string) error {
	res, err := s.db.ExecContext(ctx, `DELETE FROM uploads WHERE id = ?`, id)
	if err != nil {
		return err
	}
	if n, _ := res.RowsAffected(); n == 0 {
		return repository.ErrNotFound
	}
	return nil
}

func scanBrandKit(row *sql.Row) (*domain.BrandKit, error) {
	var kit domain.BrandKit
	var colors, logos, updated string
	err := row.Scan(&kit.UserID, &colors, &kit.DisplayFont, &kit.BodyFont, &logos, &updated)
	if errors.Is(err, sql.ErrNoRows) {
		return nil, repository.ErrNotFound
	}
	if err != nil {
		return nil, err
	}
	kit.Colors = []string{}
	kit.LogoUploadIDs = []string{}
	_ = json.Unmarshal([]byte(colors), &kit.Colors)
	_ = json.Unmarshal([]byte(logos), &kit.LogoUploadIDs)
	kit.UpdatedAt, _ = time.Parse(rfc, updated)
	return &kit, nil
}

func (s *Store) BrandKitByUser(ctx context.Context, userID string) (*domain.BrandKit, error) {
	return scanBrandKit(s.db.QueryRowContext(ctx,
		`SELECT user_id,colors,display_font,body_font,logo_ids,updated_at
		 FROM brand_kits WHERE user_id = ?`, userID))
}

func (s *Store) UpsertBrandKit(ctx context.Context, kit *domain.BrandKit) error {
	now := time.Now().UTC().Format(rfc)
	kit.UpdatedAt, _ = time.Parse(rfc, now)
	colors, _ := json.Marshal(kit.Colors)
	logos, _ := json.Marshal(kit.LogoUploadIDs)
	_, err := s.db.ExecContext(ctx, `
INSERT INTO brand_kits (user_id,colors,display_font,body_font,logo_ids,updated_at)
VALUES (?,?,?,?,?,?)
ON CONFLICT(user_id) DO UPDATE SET
  colors = excluded.colors,
  display_font = excluded.display_font,
  body_font = excluded.body_font,
  logo_ids = excluded.logo_ids,
  updated_at = excluded.updated_at`,
		kit.UserID, string(colors), kit.DisplayFont, kit.BodyFont, string(logos), now)
	return err
}

func scanVersion(row *sql.Row) (*domain.DocumentVersion, error) {
	var v domain.DocumentVersion
	var created string
	err := row.Scan(&v.ID, &v.DocumentID, &v.Data, &v.Label, &created)
	if errors.Is(err, sql.ErrNoRows) {
		return nil, repository.ErrNotFound
	}
	if err != nil {
		return nil, err
	}
	v.CreatedAt, _ = time.Parse(rfc, created)
	return &v, nil
}

func (s *Store) CreateVersion(ctx context.Context, v *domain.DocumentVersion) error {
	now := time.Now().UTC().Format(rfc)
	v.CreatedAt, _ = time.Parse(rfc, now)
	_, err := s.db.ExecContext(ctx,
		`INSERT INTO document_versions (id,document_id,data,label,created_at) VALUES (?,?,?,?,?)`,
		v.ID, v.DocumentID, v.Data, v.Label, now)
	return err
}

func (s *Store) VersionsByDocument(ctx context.Context, documentID string, limit int) ([]domain.DocumentVersion, error) {
	rows, err := s.db.QueryContext(ctx,
		`SELECT id,document_id,data,label,created_at FROM document_versions
		 WHERE document_id = ? ORDER BY created_at DESC LIMIT ?`, documentID, limit)
	if err != nil {
		return nil, err
	}
	defer rows.Close()
	var out []domain.DocumentVersion
	for rows.Next() {
		var v domain.DocumentVersion
		var created string
		if err := rows.Scan(&v.ID, &v.DocumentID, &v.Data, &v.Label, &created); err != nil {
			return nil, err
		}
		v.CreatedAt, _ = time.Parse(rfc, created)
		out = append(out, v)
	}
	return out, rows.Err()
}

func (s *Store) VersionByID(ctx context.Context, id string) (*domain.DocumentVersion, error) {
	return scanVersion(s.db.QueryRowContext(ctx,
		`SELECT id,document_id,data,label,created_at FROM document_versions WHERE id = ?`, id))
}

func (s *Store) LatestVersionTime(ctx context.Context, documentID string) (string, error) {
	var latest string
	err := s.db.QueryRowContext(ctx,
		`SELECT created_at FROM document_versions WHERE document_id = ?
		 ORDER BY created_at DESC LIMIT 1`, documentID).Scan(&latest)
	if errors.Is(err, sql.ErrNoRows) {
		return "", nil
	}
	return latest, err
}

func (s *Store) PruneVersions(ctx context.Context, documentID string, keep int) error {
	_, err := s.db.ExecContext(ctx,
		`DELETE FROM document_versions WHERE document_id = ? AND id NOT IN (
		   SELECT id FROM document_versions WHERE document_id = ?
		   ORDER BY created_at DESC LIMIT ?)`, documentID, documentID, keep)
	return err
}

func scanComment(row interface {
	Scan(...any) error
}) (*domain.Comment, error) {
	var c domain.Comment
	var created string
	var resolved int
	err := row.Scan(&c.ID, &c.DocumentID, &c.PageID, &c.AuthorID, &c.AuthorName,
		&c.Body, &c.X, &c.Y, &resolved, &created)
	if errors.Is(err, sql.ErrNoRows) {
		return nil, repository.ErrNotFound
	}
	if err != nil {
		return nil, err
	}
	c.Resolved = resolved != 0
	c.CreatedAt, _ = time.Parse(rfc, created)
	return &c, nil
}

const commentCols = `c.id,c.document_id,c.page_id,c.author_id,COALESCE(u.name,''),c.body,c.x,c.y,c.resolved,c.created_at`

func (s *Store) CreateComment(ctx context.Context, c *domain.Comment) error {
	now := time.Now().UTC().Format(rfc)
	c.CreatedAt, _ = time.Parse(rfc, now)
	_, err := s.db.ExecContext(ctx,
		`INSERT INTO comments (id,document_id,page_id,author_id,body,x,y,resolved,created_at)
		 VALUES (?,?,?,?,?,?,?,0,?)`,
		c.ID, c.DocumentID, c.PageID, c.AuthorID, c.Body, c.X, c.Y, now)
	return err
}

func (s *Store) CommentsByDocument(ctx context.Context, documentID string) ([]domain.Comment, error) {
	rows, err := s.db.QueryContext(ctx,
		`SELECT `+commentCols+` FROM comments c LEFT JOIN users u ON u.id = c.author_id
		 WHERE c.document_id = ? ORDER BY c.created_at ASC`, documentID)
	if err != nil {
		return nil, err
	}
	defer rows.Close()
	var out []domain.Comment
	for rows.Next() {
		cm, err := scanComment(rows)
		if err != nil {
			return nil, err
		}
		out = append(out, *cm)
	}
	return out, rows.Err()
}

func (s *Store) CommentByID(ctx context.Context, id string) (*domain.Comment, error) {
	return scanComment(s.db.QueryRowContext(ctx,
		`SELECT `+commentCols+` FROM comments c LEFT JOIN users u ON u.id = c.author_id WHERE c.id = ?`, id))
}

func (s *Store) SetCommentResolved(ctx context.Context, id string, resolved bool) error {
	val := 0
	if resolved {
		val = 1
	}
	res, err := s.db.ExecContext(ctx, `UPDATE comments SET resolved = ? WHERE id = ?`, val, id)
	if err != nil {
		return err
	}
	if n, _ := res.RowsAffected(); n == 0 {
		return repository.ErrNotFound
	}
	return nil
}

func (s *Store) DeleteComment(ctx context.Context, id string) error {
	res, err := s.db.ExecContext(ctx, `DELETE FROM comments WHERE id = ?`, id)
	if err != nil {
		return err
	}
	if n, _ := res.RowsAffected(); n == 0 {
		return repository.ErrNotFound
	}
	return nil
}

func (s *Store) AddCollaborator(ctx context.Context, c *domain.Collaborator) error {
	now := time.Now().UTC().Format(rfc)
	c.CreatedAt, _ = time.Parse(rfc, now)
	_, err := s.db.ExecContext(ctx, `
INSERT INTO collaborators (document_id,user_id,role,created_at) VALUES (?,?,?,?)
ON CONFLICT(document_id,user_id) DO UPDATE SET role = excluded.role`,
		c.DocumentID, c.UserID, c.Role, now)
	return err
}

func (s *Store) RemoveCollaborator(ctx context.Context, documentID, userID string) error {
	_, err := s.db.ExecContext(ctx,
		`DELETE FROM collaborators WHERE document_id = ? AND user_id = ?`, documentID, userID)
	return err
}

func scanCollaborator(row interface{ Scan(...any) error }) (*domain.Collaborator, error) {
	var c domain.Collaborator
	var created string
	err := row.Scan(&c.DocumentID, &c.UserID, &c.Role, &c.UserEmail, &c.UserName, &c.AvatarURL, &created)
	if err != nil {
		return nil, err
	}
	c.CreatedAt, _ = time.Parse(rfc, created)
	return &c, nil
}

const collabCols = `c.document_id,c.user_id,c.role,COALESCE(u.email,''),COALESCE(u.name,''),COALESCE(u.avatar_url,''),c.created_at`

func (s *Store) CollaboratorsByDocument(ctx context.Context, documentID string) ([]domain.Collaborator, error) {
	rows, err := s.db.QueryContext(ctx,
		`SELECT `+collabCols+` FROM collaborators c LEFT JOIN users u ON u.id = c.user_id
		 WHERE c.document_id = ? ORDER BY c.created_at ASC`, documentID)
	if err != nil {
		return nil, err
	}
	defer rows.Close()
	var out []domain.Collaborator
	for rows.Next() {
		c, err := scanCollaborator(rows)
		if err != nil {
			return nil, err
		}
		out = append(out, *c)
	}
	return out, rows.Err()
}

func (s *Store) CollaboratorRole(ctx context.Context, documentID, userID string) (string, error) {
	var role string
	err := s.db.QueryRowContext(ctx,
		`SELECT role FROM collaborators WHERE document_id = ? AND user_id = ?`, documentID, userID).Scan(&role)
	if errors.Is(err, sql.ErrNoRows) {
		return "", repository.ErrNotFound
	}
	return role, err
}

func (s *Store) DocumentsSharedWithUser(ctx context.Context, userID string) ([]domain.Document, error) {
	rows, err := s.db.QueryContext(ctx,
		`SELECT d.id,d.owner_id,d.title,d.type,d.width,d.height,d.data,d.share_token,d.created_at,d.updated_at
		 FROM documents d JOIN collaborators c ON c.document_id = d.id
		 WHERE c.user_id = ? ORDER BY d.updated_at DESC`, userID)
	if err != nil {
		return nil, err
	}
	defer rows.Close()
	var out []domain.Document
	for rows.Next() {
		var d domain.Document
		var created, updated string
		if err := rows.Scan(&d.ID, &d.OwnerID, &d.Title, &d.Type,
			&d.Width, &d.Height, &d.Data, &d.ShareToken, &created, &updated); err != nil {
			return nil, err
		}
		d.CreatedAt, _ = time.Parse(rfc, created)
		d.UpdatedAt, _ = time.Parse(rfc, updated)
		out = append(out, d)
	}
	return out, rows.Err()
}

func (s *Store) CreateInvite(ctx context.Context, i *domain.Invite) error {
	now := time.Now().UTC().Format(rfc)
	i.CreatedAt, _ = time.Parse(rfc, now)
	_, err := s.db.ExecContext(ctx,
		`INSERT INTO invites (token,document_id,role,email,created_by,created_at) VALUES (?,?,?,?,?,?)`,
		i.Token, i.DocumentID, i.Role, i.Email, i.CreatedBy, now)
	return err
}

func (s *Store) InviteByToken(ctx context.Context, token string) (*domain.Invite, error) {
	var i domain.Invite
	var created string
	err := s.db.QueryRowContext(ctx,
		`SELECT token,document_id,role,email,created_by,created_at FROM invites WHERE token = ?`, token).
		Scan(&i.Token, &i.DocumentID, &i.Role, &i.Email, &i.CreatedBy, &created)
	if errors.Is(err, sql.ErrNoRows) {
		return nil, repository.ErrNotFound
	}
	if err != nil {
		return nil, err
	}
	i.CreatedAt, _ = time.Parse(rfc, created)
	return &i, nil
}

func (s *Store) DeleteInvite(ctx context.Context, token string) error {
	_, err := s.db.ExecContext(ctx, `DELETE FROM invites WHERE token = ?`, token)
	return err
}
