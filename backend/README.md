# Glybette Backend

Go + Gin modular monolith for the Glybette platform.

## Architecture

Ports-and-adapters (hexagonal) inside a modular monolith:

```
cmd/api           composition root — config, adapters, server bootstrap
internal/
  config/         env-driven configuration, production validation
  domain/         User, Role (user | admin), OTPChallenge
  repository/     persistence ports (interfaces)
    sqlite/       SQLite adapter (modernc.org/sqlite, no CGO, WAL mode)
  mail/           Mailer port → SMTP adapter (STARTTLS/TLS) + email templates
  token/          Issuer port → JWT HS256 adapter (role claim)
  oauth/          Provider strategy + factory (google, github)
  service/        AuthService facade — OTP lifecycle, OAuth, roles
  transport/http/ gin router, handlers, middleware
```

Patterns: Strategy + Factory (OAuth providers), Adapter (sqlite, SMTP, JWT),
Facade (AuthService), middleware chain (security → CORS → rate-limit → guard).

## Auth flow

1. `POST /api/v1/auth/otp/request` `{email}` → 6-digit code by email
   (SHA-256+pepper hash stored, 10 min TTL, 5 attempts, 60 s resend cooldown)
2. `POST /api/v1/auth/otp/verify` `{email, code}` → JWT + user (role)
3. `GET /api/v1/auth/oauth/{google|github}` → consent redirect (state cookie)
4. `GET /api/v1/auth/oauth/{provider}/callback` → JWT → redirect to SPA
5. `GET /api/v1/me` (Bearer) · `GET /api/v1/admin/users` (admin only)

Rate limiting: per-IP token bucket on `/auth/*` (RATE_PER_MIN), per-email
resend cooldown. No passwords anywhere.

## Run

```sh
cp .env.example .env   # fill secrets
go run ./cmd/api       # :8080
go test ./...
```

Docker: `docker compose up -d --build` from the repo root (frontend nginx
proxies `/api/` to this service over `glybette-net`).
