-- The plan's metering table: one row per account, unit and month
-- (backend contract: usage_allowances). Existing paid usage from the
-- carried usage_counters rows is backfilled so buyers keep their used
-- counts across the rename to hd_render.
CREATE TABLE IF NOT EXISTS usage_allowances (
  id INTEGER PRIMARY KEY AUTOINCREMENT,
  visitor_key TEXT NOT NULL DEFAULT '',
  user_id TEXT NOT NULL,
  unit TEXT NOT NULL DEFAULT 'hd_render',
  period_start TEXT NOT NULL,
  count INTEGER NOT NULL DEFAULT 0,
  created_at TEXT NOT NULL,
  UNIQUE (user_id, unit, period_start)
);
CREATE INDEX IF NOT EXISTS idx_usage_allowances_user_period
  ON usage_allowances (user_id, period_start);
INSERT OR IGNORE INTO usage_allowances (visitor_key, user_id, unit, period_start, count, created_at)
SELECT '', user_id, 'hd_render', period, count, datetime('now')
FROM usage_counters
WHERE metric IN ('hd_export', 'hd_render');
