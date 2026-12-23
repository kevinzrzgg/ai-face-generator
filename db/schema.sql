-- db/schema.sql — the site's whole D1 schema in apply order (the same
-- statements as migrations/0001..0007, which the deploy applies with
-- wrangler d1 migrations apply). The backend checker applies this file to an
-- empty D1 to judge the API routes, so it stays in lock-step with the
-- migrations; a schema change goes into a new migration AND this file.

-- ==== migrations/0001_hd_exports.sql ====
CREATE TABLE hd_exports (id TEXT PRIMARY KEY, user_id TEXT NOT NULL, seed INTEGER NOT NULL, params TEXT NOT NULL, r2_key TEXT NOT NULL, created_at TEXT NOT NULL);
CREATE INDEX idx_hd_exports_user ON hd_exports (user_id, created_at);

-- ==== migrations/0002_core.sql ====
-- Tables the site's Worker API needs beyond the HD-export migration:
-- sessions/users (sign-in), orders (payments), usage counters, the contact
-- inbox and the aggregate event store. Applied with
--   npx wrangler d1 migrations apply DB --env preview --remote
--   npx wrangler d1 migrations apply DB --env production --remote
CREATE TABLE IF NOT EXISTS users (
  id TEXT PRIMARY KEY,
  email TEXT NOT NULL UNIQUE,
  google_sub TEXT,
  tier TEXT NOT NULL DEFAULT 'free',
  credits INTEGER NOT NULL DEFAULT 0,
  created_at TEXT NOT NULL
);
CREATE TABLE IF NOT EXISTS sessions (
  id TEXT PRIMARY KEY,
  user_id TEXT NOT NULL,
  created_at TEXT NOT NULL,
  expires_at TEXT NOT NULL
);
CREATE INDEX IF NOT EXISTS idx_sessions_user ON sessions (user_id);
CREATE TABLE IF NOT EXISTS orders (
  id TEXT PRIMARY KEY,
  user_id TEXT,
  email TEXT,
  provider TEXT NOT NULL DEFAULT 'waffo',
  product TEXT,
  tier TEXT,
  status TEXT NOT NULL,
  amount_usd REAL,
  provider_ref TEXT,
  created_at TEXT NOT NULL
);
CREATE INDEX IF NOT EXISTS idx_orders_user ON orders (user_id, created_at);
CREATE TABLE IF NOT EXISTS usage_counters (
  user_id TEXT NOT NULL,
  period TEXT NOT NULL,
  metric TEXT NOT NULL,
  count INTEGER NOT NULL DEFAULT 0,
  PRIMARY KEY (user_id, period, metric)
);
CREATE TABLE IF NOT EXISTS shipsite_contact_messages (
  id TEXT PRIMARY KEY,
  name TEXT,
  email TEXT NOT NULL,
  message TEXT NOT NULL,
  ip_hash TEXT,
  user_agent TEXT,
  created_at TEXT NOT NULL
);
CREATE INDEX IF NOT EXISTS idx_contact_ip ON shipsite_contact_messages (ip_hash, created_at);
CREATE TABLE IF NOT EXISTS shipsite_events (
  day TEXT NOT NULL,
  name TEXT NOT NULL,
  path TEXT NOT NULL,
  props TEXT,
  count INTEGER NOT NULL DEFAULT 0,
  PRIMARY KEY (day, name, path)
);

-- ==== migrations/0003_events_shape.sql ====
-- Shipsite's copy (Studio's data view) reads shipsite_events in the
-- measurement contract's per-row shape:
--   id TEXT PRIMARY KEY, name, path, props (JSON text), occurred_at (ISO), sid
-- The table this site had was a daily aggregate (day, name, path, props,
-- count) from an earlier measurement mode, so it is renamed — its rows stay
-- in the database, nothing is dropped — and the contract's table takes the
-- name the kit and the Worker write to. Applied with
--   npx wrangler d1 migrations apply DB --env preview --remote
--   npx wrangler d1 migrations apply DB --env production --remote
ALTER TABLE shipsite_events RENAME TO shipsite_events_daily;

CREATE TABLE shipsite_events (
  id TEXT PRIMARY KEY,
  name TEXT NOT NULL,
  path TEXT NOT NULL,
  props TEXT,
  occurred_at TEXT NOT NULL,
  sid TEXT
);

CREATE INDEX IF NOT EXISTS idx_shipsite_events_occurred ON shipsite_events (occurred_at);

-- ==== migrations/0004_shipsite_sessions.sql ====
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

-- ==== migrations/0005_contact_payload.sql ====
-- Shipsite's contact contract (Studio's inbox view and the QA probe) reads
-- shipsite_contact_messages per row as:
--   id ("msg_" + 16 hex), path, payload (JSON text with name, email,
--   message), created_at — beside this site's own columns. The table here
-- predates that shape (uuid ids, plain columns, no path or payload), so the
-- two columns are added and existing rows are backfilled from them.
-- Applied with
--   npx wrangler d1 migrations apply DB --env preview --remote
--   npx wrangler d1 migrations apply DB --env production --remote
ALTER TABLE shipsite_contact_messages ADD COLUMN payload TEXT;
ALTER TABLE shipsite_contact_messages ADD COLUMN path TEXT;

UPDATE shipsite_contact_messages
SET payload = json_object('name', name, 'email', email, 'message', message),
    path = '/contact/'
WHERE payload IS NULL OR path IS NULL;

-- ==== migrations/0006_pay_events.sql ====
-- Payments: the plan grace a cancelled subscription keeps (plan_until) and
-- the webhook delivery deduplication table. Applied with
--   npx wrangler d1 migrations apply DB --env preview --remote
--   npx wrangler d1 migrations apply DB --env production --remote
ALTER TABLE users ADD COLUMN plan_until TEXT;
CREATE TABLE IF NOT EXISTS pay_events (
  event_type TEXT NOT NULL,
  event_id TEXT NOT NULL,
  order_id TEXT,
  processed_at TEXT NOT NULL,
  PRIMARY KEY (event_type, event_id)
);

-- ==== migrations/0007_reminder_consent.sql ====
-- Abandoned-checkout recovery (owner request orq_rhdosi41re): a reminder may
-- go to a buyer only when that buyer explicitly agreed to be reminded. The
-- consent lives on the buyer's own row; NULL or 0 means NO consent (the
-- default for every existing row — nothing is contacted until the buyer
-- opts in). Applied with
--   npx wrangler d1 migrations apply DB --env preview --remote
--   npx wrangler d1 migrations apply DB --env production --remote
ALTER TABLE users ADD COLUMN reminder_consent INTEGER;
