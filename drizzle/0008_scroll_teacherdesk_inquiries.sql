CREATE TABLE IF NOT EXISTS scroll_teacherdesk_codes (
  account_id TEXT PRIMARY KEY NOT NULL REFERENCES scroll_accounts(id) ON DELETE CASCADE,
  code TEXT NOT NULL UNIQUE
);
--> statement-breakpoint
CREATE TABLE IF NOT EXISTS scroll_teacherdesk_inquiries (
  id TEXT PRIMARY KEY NOT NULL,
  teacher_id TEXT NOT NULL REFERENCES scroll_accounts(id) ON DELETE CASCADE,
  student_id TEXT NOT NULL REFERENCES scroll_accounts(id) ON DELETE CASCADE,
  opportunity_id TEXT NOT NULL,
  message TEXT NOT NULL CHECK (length(message) BETWEEN 1 AND 500),
  shared_context TEXT,
  reviewed INTEGER NOT NULL DEFAULT 0 CHECK (reviewed IN (0,1)),
  created_at INTEGER NOT NULL,
  expires_at INTEGER NOT NULL,
  CHECK (teacher_id <> student_id)
);
--> statement-breakpoint
CREATE INDEX IF NOT EXISTS scroll_teacherdesk_recipient ON scroll_teacherdesk_inquiries(teacher_id, created_at);
--> statement-breakpoint
CREATE INDEX IF NOT EXISTS scroll_teacherdesk_sender ON scroll_teacherdesk_inquiries(student_id, created_at);
--> statement-breakpoint
CREATE INDEX IF NOT EXISTS scroll_teacherdesk_expiry ON scroll_teacherdesk_inquiries(expires_at);
