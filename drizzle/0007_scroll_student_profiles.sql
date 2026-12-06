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
--> statement-breakpoint
CREATE TABLE IF NOT EXISTS scroll_verified_teachers (
  email TEXT PRIMARY KEY NOT NULL CHECK (email=lower(trim(email)))
);
--> statement-breakpoint
CREATE TABLE IF NOT EXISTS scroll_teacher_drafts (
  id TEXT PRIMARY KEY NOT NULL,
  account_id TEXT NOT NULL REFERENCES scroll_accounts(id) ON DELETE CASCADE,
  title TEXT NOT NULL,
  category TEXT NOT NULL CHECK (category IN ('Internship','Job','Scholarship','Camp','Volunteer','Other')),
  apply_url TEXT NOT NULL,
  summary TEXT NOT NULL,
  created_at INTEGER NOT NULL
);
--> statement-breakpoint
CREATE INDEX IF NOT EXISTS scroll_teacher_drafts_owner ON scroll_teacher_drafts(account_id, created_at);
