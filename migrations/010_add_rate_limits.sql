-- Migration 010: Add rate_limits table
-- Counts sign-in, sign-up and verification attempts so passwords and codes
-- cannot be guessed without limit (see lib/rate-limit.ts).

CREATE TABLE IF NOT EXISTS rate_limits (
  key TEXT PRIMARY KEY,
  attempts INTEGER NOT NULL,
  resets_at TIMESTAMPTZ NOT NULL
);

-- Same reason as migration 009: no access through the public Supabase API.
ALTER TABLE rate_limits ENABLE ROW LEVEL SECURITY;
