// Package sqlite adapts the repository ports onto an embedded SQLite
// database via the pure-Go modernc.org/sqlite driver (no CGO).
package sqlite

import (
	"context"
	"database/sql"
	"errors"
	"fmt"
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
`)
	return err
}

func (s *Store) Close() error { return s.db.Close() }

const rfc = "2006-01-02T15:04:05.999999999Z07:00"

func scanUser(row *sql.Row) (*domain.User, error) {
	var u domain.User
	var created, updated string
	err := row.Scan(&u.ID, &u.Email, &u.Name, &u.Role, &u.Provider,
		&u.ProviderID, &created, &updated)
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
		`SELECT id,email,name,role,provider,provider_id,created_at,updated_at
		 FROM users WHERE email = ?`, email))
}

func (s *Store) ByID(ctx context.Context, id string) (*domain.User, error) {
	return scanUser(s.db.QueryRowContext(ctx,
		`SELECT id,email,name,role,provider,provider_id,created_at,updated_at
		 FROM users WHERE id = ?`, id))
}

// Upsert creates the user or refreshes provider identity on conflict.
func (s *Store) Upsert(ctx context.Context, u *domain.User) (*domain.User, error) {
	now := time.Now().UTC().Format(rfc)
	_, err := s.db.ExecContext(ctx, `
INSERT INTO users (id,email,name,role,provider,provider_id,created_at,updated_at)
VALUES (?,?,?,?,?,?,?,?)
ON CONFLICT(email) DO UPDATE SET
  name = CASE WHEN excluded.name != '' THEN excluded.name ELSE users.name END,
  provider = excluded.provider,
  provider_id = CASE WHEN excluded.provider_id != '' THEN excluded.provider_id ELSE users.provider_id END,
  updated_at = excluded.updated_at`,
		u.ID, u.Email, u.Name, string(u.Role), u.Provider, u.ProviderID, now, now)
	if err != nil {
		return nil, err
	}
	return s.ByEmail(ctx, u.Email)
}

func (s *Store) List(ctx context.Context, limit, offset int) ([]domain.User, error) {
	rows, err := s.db.QueryContext(ctx,
		`SELECT id,email,name,role,provider,provider_id,created_at,updated_at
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
			&u.ProviderID, &created, &updated); err != nil {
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
