ALTER TABLE `guests` ADD `sort_order` integer DEFAULT 0 NOT NULL;
--> statement-breakpoint
UPDATE `guests` SET `sort_order` = `rowid`;
