ALTER TABLE `cost_items` ADD `is_paid` integer DEFAULT false NOT NULL;
--> statement-breakpoint
ALTER TABLE `cost_items` ADD `paid_by` text DEFAULT 'shared' NOT NULL;
--> statement-breakpoint
ALTER TABLE `cost_items` ADD `paid_at` text;
