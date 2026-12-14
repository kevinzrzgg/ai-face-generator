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
