CREATE TABLE `contest_entries` (
	`id` text PRIMARY KEY NOT NULL,
	`contest_id` text NOT NULL,
	`email` text NOT NULL,
	`normalized_email` text NOT NULL,
	`first_name` text,
	`village` text NOT NULL,
	`source` text DEFAULT 'site' NOT NULL,
	`newsletter_opt_in` integer DEFAULT false NOT NULL,
	`consent_version` text DEFAULT '2026-11-v1' NOT NULL,
	`consent_at` text NOT NULL,
	`confirm_token_hash` text NOT NULL,
	`confirmed_at` text,
	`prize_kind` text,
	`prize_label` text,
	`prize_code` text,
	`redeemed_at` text,
	`redeemed_by` text,
	`created_at` text DEFAULT (strftime('%Y-%m-%dT%H:%M:%fZ', 'now')) NOT NULL,
	FOREIGN KEY (`contest_id`) REFERENCES `contests`(`id`) ON UPDATE no action ON DELETE cascade
);
--> statement-breakpoint
CREATE UNIQUE INDEX `contest_entries_confirm_token_hash_unique` ON `contest_entries` (`confirm_token_hash`);--> statement-breakpoint
CREATE UNIQUE INDEX `contest_entries_prize_code_unique` ON `contest_entries` (`prize_code`);--> statement-breakpoint
CREATE UNIQUE INDEX `contest_entries_contest_email_uidx` ON `contest_entries` (`contest_id`,`normalized_email`);--> statement-breakpoint
CREATE INDEX `contest_entries_contest_village_idx` ON `contest_entries` (`contest_id`,`village`);--> statement-breakpoint
CREATE TABLE `contests` (
	`id` text PRIMARY KEY NOT NULL,
	`slug` text NOT NULL,
	`title` text NOT NULL,
	`tagline` text NOT NULL,
	`starts_at` text NOT NULL,
	`ends_at` text NOT NULL,
	`prize_valid_until` text NOT NULL,
	`status` text DEFAULT 'draft' NOT NULL,
	`all_win` integer DEFAULT true NOT NULL,
	`prize_plan` text NOT NULL,
	`drawn_at` text,
	`created_at` text DEFAULT (strftime('%Y-%m-%dT%H:%M:%fZ', 'now')) NOT NULL,
	`updated_at` text DEFAULT (strftime('%Y-%m-%dT%H:%M:%fZ', 'now')) NOT NULL
);
--> statement-breakpoint
CREATE UNIQUE INDEX `contests_slug_unique` ON `contests` (`slug`);