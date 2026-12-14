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
