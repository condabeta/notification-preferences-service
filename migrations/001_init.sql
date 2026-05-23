CREATE TABLE IF NOT EXISTS user_preferences (
    user_id      TEXT PRIMARY KEY,
    preferences  JSONB NOT NULL DEFAULT '{}'::jsonb,
    quiet_hours  JSONB,
    updated_at   TIMESTAMPTZ NOT NULL DEFAULT NOW()
);

CREATE TABLE IF NOT EXISTS global_policies (
    id                TEXT PRIMARY KEY,
    notification_type TEXT,
    channel           TEXT,
    region            TEXT,
    action            TEXT NOT NULL DEFAULT 'deny',
    description       TEXT NOT NULL DEFAULT ''
);

CREATE INDEX IF NOT EXISTS global_policies_match_idx
    ON global_policies (notification_type, channel, region);
