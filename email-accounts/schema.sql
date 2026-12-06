CREATE TABLE IF NOT EXISTS scroll_accounts (
  id TEXT PRIMARY KEY, email TEXT NOT NULL UNIQUE, password_hash TEXT NOT NULL,
  created_at INTEGER NOT NULL
);
CREATE TABLE IF NOT EXISTS scroll_sessions (
  token_hash TEXT PRIMARY KEY, account_id TEXT NOT NULL REFERENCES scroll_accounts(id) ON DELETE CASCADE,
  expires INTEGER NOT NULL
);
CREATE INDEX IF NOT EXISTS scroll_sessions_account ON scroll_sessions(account_id);
CREATE INDEX IF NOT EXISTS scroll_sessions_expiry ON scroll_sessions(expires);
CREATE TABLE IF NOT EXISTS scroll_email_tokens (
  token_hash TEXT PRIMARY KEY, email TEXT NOT NULL, purpose TEXT NOT NULL CHECK(purpose IN ('signup','reset')),
  expires INTEGER NOT NULL
);
CREATE INDEX IF NOT EXISTS scroll_email_expiry ON scroll_email_tokens(expires);
CREATE TABLE IF NOT EXISTS scroll_rate_limit (
  key TEXT PRIMARY KEY, bucket INTEGER NOT NULL, attempts INTEGER NOT NULL
);
CREATE INDEX IF NOT EXISTS scroll_rate_expiry ON scroll_rate_limit(bucket);
CREATE TABLE IF NOT EXISTS scroll_student_profiles (
  account_id TEXT PRIMARY KEY NOT NULL REFERENCES scroll_accounts(id) ON DELETE CASCADE,
  grade INTEGER CHECK (grade BETWEEN 9 AND 12),
  age_range TEXT CHECK (age_range IN ('13-15','16-17','18+')),
  graduation_year INTEGER CHECK (graduation_year BETWEEN 2020 AND 2200),
  gpa REAL CHECK (gpa BETWEEN 0 AND 5),
  career_interests TEXT NOT NULL,
  internship_interests TEXT NOT NULL,
  updated_at INTEGER NOT NULL
);
CREATE TABLE IF NOT EXISTS scroll_verified_teachers (
  email TEXT PRIMARY KEY NOT NULL CHECK (email=lower(trim(email)))
);
CREATE TABLE IF NOT EXISTS scroll_teacher_drafts (
  id TEXT PRIMARY KEY NOT NULL,
  account_id TEXT NOT NULL REFERENCES scroll_accounts(id) ON DELETE CASCADE,
  title TEXT NOT NULL,
  category TEXT NOT NULL CHECK (category IN ('Internship','Job','Scholarship','Camp','Volunteer','Other')),
  apply_url TEXT NOT NULL,
  summary TEXT NOT NULL,
  created_at INTEGER NOT NULL
);
CREATE INDEX IF NOT EXISTS scroll_teacher_drafts_owner ON scroll_teacher_drafts(account_id, created_at);
CREATE TABLE IF NOT EXISTS scroll_teacherdesk_codes (
  account_id TEXT PRIMARY KEY NOT NULL REFERENCES scroll_accounts(id) ON DELETE CASCADE,
  code TEXT NOT NULL UNIQUE
);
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
CREATE INDEX IF NOT EXISTS scroll_teacherdesk_recipient ON scroll_teacherdesk_inquiries(teacher_id, created_at);
CREATE INDEX IF NOT EXISTS scroll_teacherdesk_sender ON scroll_teacherdesk_inquiries(student_id, created_at);
CREATE INDEX IF NOT EXISTS scroll_teacherdesk_expiry ON scroll_teacherdesk_inquiries(expires_at);
