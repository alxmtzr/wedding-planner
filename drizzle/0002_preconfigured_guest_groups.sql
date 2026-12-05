CREATE TABLE `guest_groups` (
	`id` text PRIMARY KEY NOT NULL,
	`project_id` text NOT NULL,
	`name` text NOT NULL,
	`sort_order` integer DEFAULT 0 NOT NULL,
	`created_at` text DEFAULT (strftime('%Y-%m-%dT%H:%M:%fZ','now')) NOT NULL,
	`updated_at` text DEFAULT (strftime('%Y-%m-%dT%H:%M:%fZ','now')) NOT NULL,
	`created_by` text,
	`updated_by` text,
	FOREIGN KEY (`project_id`) REFERENCES `projects`(`id`) ON UPDATE no action ON DELETE cascade
);
--> statement-breakpoint
CREATE UNIQUE INDEX `guest_groups_project_name_idx` ON `guest_groups` (`project_id`,`name`);
--> statement-breakpoint
INSERT OR IGNORE INTO `guest_groups` (`id`, `project_id`, `name`, `sort_order`)
SELECT lower(hex(randomblob(16))), `project_id`, `group_name`, 0
FROM (SELECT DISTINCT `project_id`, `group_name` FROM `guests` WHERE `group_name` != '');