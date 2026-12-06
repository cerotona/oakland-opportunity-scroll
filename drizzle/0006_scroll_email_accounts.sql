CREATE TABLE IF NOT EXISTS scroll_accounts (
  id TEXT PRIMARY KEY, email TEXT NOT NULL UNIQUE, password_hash TEXT NOT NULL,
  created_at INTEGER NOT NULL
);
--> statement-breakpoint
CREATE TABLE IF NOT EXISTS scroll_sessions (
  token_hash TEXT PRIMARY KEY, account_id TEXT NOT NULL REFERENCES scroll_accounts(id) ON DELETE CASCADE,
  expires INTEGER NOT NULL
);
--> statement-breakpoint
CREATE INDEX IF NOT EXISTS scroll_sessions_account ON scroll_sessions(account_id);
--> statement-breakpoint
CREATE INDEX IF NOT EXISTS scroll_sessions_expiry ON scroll_sessions(expires);
--> statement-breakpoint
CREATE TABLE IF NOT EXISTS scroll_email_tokens (
  token_hash TEXT PRIMARY KEY, email TEXT NOT NULL, purpose TEXT NOT NULL CHECK(purpose IN ('signup','reset')),
  expires INTEGER NOT NULL
);
--> statement-breakpoint
CREATE INDEX IF NOT EXISTS scroll_email_expiry ON scroll_email_tokens(expires);
--> statement-breakpoint
CREATE TABLE IF NOT EXISTS scroll_rate_limit (
  key TEXT PRIMARY KEY, bucket INTEGER NOT NULL, attempts INTEGER NOT NULL
);
--> statement-breakpoint
CREATE INDEX IF NOT EXISTS scroll_rate_expiry ON scroll_rate_limit(bucket);
