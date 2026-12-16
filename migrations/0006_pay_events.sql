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
