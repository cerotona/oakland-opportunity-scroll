CREATE TABLE `student_connections` (
	`id` text PRIMARY KEY NOT NULL,
	`student_a_id` text NOT NULL,
	`student_b_id` text NOT NULL,
	`requested_by_id` text NOT NULL,
	`status` text DEFAULT 'pending' NOT NULL,
	`blocked_by_id` text,
	`created_at` text NOT NULL,
	`updated_at` text NOT NULL
);
--> statement-breakpoint
CREATE UNIQUE INDEX `student_connections_pair_unique` ON `student_connections` (`student_a_id`,`student_b_id`);--> statement-breakpoint
CREATE INDEX `student_connections_a_idx` ON `student_connections` (`student_a_id`);--> statement-breakpoint
CREATE INDEX `student_connections_b_idx` ON `student_connections` (`student_b_id`);--> statement-breakpoint
CREATE TABLE `student_messages` (
	`id` text PRIMARY KEY NOT NULL,
	`connection_id` text NOT NULL,
	`sender_id` text NOT NULL,
	`body` text NOT NULL,
	`created_at` text NOT NULL
);
--> statement-breakpoint
CREATE INDEX `student_messages_connection_created_idx` ON `student_messages` (`connection_id`,`created_at`);--> statement-breakpoint
CREATE TABLE `student_reports` (
	`id` text PRIMARY KEY NOT NULL,
	`connection_id` text NOT NULL,
	`reporter_id` text NOT NULL,
	`reported_user_id` text NOT NULL,
	`message_id` text,
	`reason` text NOT NULL,
	`details` text DEFAULT '' NOT NULL,
	`created_at` text NOT NULL
);
--> statement-breakpoint
ALTER TABLE `app_users` ADD `peer_code` text;--> statement-breakpoint
CREATE UNIQUE INDEX `app_users_peer_code_unique` ON `app_users` (`peer_code`);