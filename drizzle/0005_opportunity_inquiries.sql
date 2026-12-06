CREATE TABLE `opportunity_inquiries` (
	`id` text PRIMARY KEY NOT NULL,
	`counselor_user_id` text NOT NULL,
	`student_user_id` text NOT NULL,
	`opportunity_id` text NOT NULL,
	`message` text NOT NULL,
	`profile_snapshot_json` text NOT NULL,
	`status` text DEFAULT 'new' NOT NULL,
	`created_at` text NOT NULL
);
--> statement-breakpoint
CREATE INDEX `opportunity_inquiries_counselor_created_idx` ON `opportunity_inquiries` (`counselor_user_id`,`created_at`);--> statement-breakpoint
ALTER TABLE `app_users` ADD `counselor_code` text;--> statement-breakpoint
CREATE UNIQUE INDEX `app_users_counselor_code_unique` ON `app_users` (`counselor_code`);