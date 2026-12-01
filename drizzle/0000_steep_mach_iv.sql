CREATE TABLE `student_profiles` (
	`user_id` text PRIMARY KEY NOT NULL,
	`age` integer NOT NULL,
	`grade` text NOT NULL,
	`gpa_hundredths` integer,
	`oakland_resident` integer NOT NULL,
	`interests_json` text DEFAULT '[]' NOT NULL,
	`preferred_type` text DEFAULT 'both' NOT NULL,
	`saved_ids_json` text DEFAULT '[]' NOT NULL,
	`updated_at` text NOT NULL
);
