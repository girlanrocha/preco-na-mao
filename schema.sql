CREATE TABLE IF NOT EXISTS vp_guide_records (
 id TEXT PRIMARY KEY,
 kind TEXT NOT NULL CHECK(kind IN ('companies','offers','coupons','infos')),
 document TEXT NOT NULL,
 updated_at INTEGER NOT NULL
);
CREATE INDEX IF NOT EXISTS vp_guide_kind ON vp_guide_records(kind);
CREATE TABLE IF NOT EXISTS vp_admin_attempts (
 ip_hash TEXT PRIMARY KEY,
 started_at INTEGER NOT NULL,
 attempts INTEGER NOT NULL DEFAULT 0
);
