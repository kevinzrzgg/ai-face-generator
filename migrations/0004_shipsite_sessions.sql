-- shipsite_sessions: the sign-in session store the Shipsite sign-in contract
-- names (id, token_hash = the cookie token's SHA-256 hex, user_sub,
-- user_email, expires_at as an ISO time). The site's own Google sign-in
-- writes it (cookie shipsite_session = "<id>.<token>"), and a planted test
-- row is read by the same /api/auth/me route. Apply with
--   npx wrangler d1 migrations apply DB --env preview --remote
--   npx wrangler d1 migrations apply DB --env production --remote
CREATE TABLE IF NOT EXISTS shipsite_sessions (
  id TEXT PRIMARY KEY,
  token_hash TEXT NOT NULL,
  user_sub TEXT,
  user_email TEXT NOT NULL,
  expires_at TEXT NOT NULL
);
CREATE INDEX IF NOT EXISTS idx_shipsite_sessions_email ON shipsite_sessions (user_email);
-- The display fields /api/auth/me answers (the Google name and picture) and
-- the paid-state fields the pay routes read.
ALTER TABLE users ADD COLUMN name TEXT;
ALTER TABLE users ADD COLUMN picture TEXT;
ALTER TABLE users ADD COLUMN subscription_active INTEGER NOT NULL DEFAULT 0;
ALTER TABLE users ADD COLUMN subscription_tier TEXT;
