CREATE TABLE `application_tracker` (
	`id` text PRIMARY KEY NOT NULL,
	`user_id` text NOT NULL,
	`opportunity_id` text NOT NULL,
	`status` text DEFAULT 'interested' NOT NULL,
	`deadline` text,
	`notes` text DEFAULT '' NOT NULL,
	`created_at` text NOT NULL,
	`updated_at` text NOT NULL
);
--> statement-breakpoint
CREATE UNIQUE INDEX `application_tracker_user_opportunity_unique` ON `application_tracker` (`user_id`,`opportunity_id`);--> statement-breakpoint
CREATE INDEX `application_tracker_user_deadline_idx` ON `application_tracker` (`user_id`,`deadline`);--> statement-breakpoint
CREATE TABLE `writing_drafts` (
	`id` text PRIMARY KEY NOT NULL,
	`user_id` text NOT NULL,
	`opportunity_id` text NOT NULL,
	`prompt` text DEFAULT '' NOT NULL,
	`format` text NOT NULL,
	`body` text NOT NULL,
	`created_at` text NOT NULL,
	`updated_at` text NOT NULL
);
--> statement-breakpoint
CREATE INDEX `writing_drafts_user_idx` ON `writing_drafts` (`user_id`);