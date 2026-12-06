CREATE TABLE `counselor_access` (
  `user_id` text PRIMARY KEY NOT NULL,
  `public_id` text NOT NULL UNIQUE,
  `display_name` text NOT NULL,
  `role` text NOT NULL CHECK (`role` IN ('counselor', 'admin'))
);
--> statement-breakpoint
CREATE TABLE `counselor_postings` (
  `id` text PRIMARY KEY NOT NULL,
  `author_id` text NOT NULL,
  `title` text NOT NULL,
  `organization` text NOT NULL,
  `type` text NOT NULL CHECK (`type` IN ('internship', 'job', 'scholarship')),
  `summary` text NOT NULL,
  `eligibility` text NOT NULL,
  `offer` text NOT NULL,
  `location` text NOT NULL,
  `url` text NOT NULL,
  `min_age` integer NOT NULL CHECK (`min_age` BETWEEN 14 AND 19),
  `max_age` integer NOT NULL CHECK (`max_age` BETWEEN `min_age` AND 19),
  `deadline` text NOT NULL,
  `created_at` text NOT NULL,
  `archived_at` text
);
--> statement-breakpoint
CREATE INDEX `counselor_public_idx` ON `counselor_postings` (`archived_at`, `deadline`, `created_at`);
--> statement-breakpoint
CREATE INDEX `counselor_author_idx` ON `counselor_postings` (`author_id`, `created_at`);

--> statement-breakpoint
CREATE TABLE `counselor_follows` (
  `student_id` text NOT NULL,
  `counselor_public_id` text NOT NULL REFERENCES `counselor_access`(`public_id`) ON DELETE CASCADE,
  PRIMARY KEY (`student_id`, `counselor_public_id`)
);
--> statement-breakpoint
CREATE TABLE `verified_school_memberships` (
  `user_id` text PRIMARY KEY NOT NULL,
  `school_id` text NOT NULL
);
--> statement-breakpoint
CREATE TABLE `gpa_shares` (
  `student_id` text NOT NULL,
  `counselor_public_id` text NOT NULL REFERENCES `counselor_access`(`public_id`) ON DELETE CASCADE,
  `school_id` text NOT NULL,
  PRIMARY KEY (`student_id`, `counselor_public_id`)
);
--> statement-breakpoint
CREATE INDEX `gpa_shares_counselor_idx` ON `gpa_shares` (`counselor_public_id`,`school_id`);
