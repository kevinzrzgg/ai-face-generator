CREATE TABLE hd_exports (id TEXT PRIMARY KEY, user_id TEXT NOT NULL, seed INTEGER NOT NULL, params TEXT NOT NULL, r2_key TEXT NOT NULL, created_at TEXT NOT NULL);
CREATE INDEX idx_hd_exports_user ON hd_exports (user_id, created_at);
