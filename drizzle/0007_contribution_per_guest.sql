ALTER TABLE `contributions` ADD `kind` text DEFAULT 'flat' NOT NULL;
--> statement-breakpoint
ALTER TABLE `contributions` ADD `adults_only` integer DEFAULT true NOT NULL;
