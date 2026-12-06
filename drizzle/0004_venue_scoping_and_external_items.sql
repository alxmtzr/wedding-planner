ALTER TABLE `offers` ADD `venue_offer_ids` text DEFAULT '[]' NOT NULL;
--> statement-breakpoint
ALTER TABLE `cost_items` ADD `is_external` integer DEFAULT false NOT NULL;
--> statement-breakpoint
ALTER TABLE `cost_items` ADD `vendor_origin` text DEFAULT '' NOT NULL;
