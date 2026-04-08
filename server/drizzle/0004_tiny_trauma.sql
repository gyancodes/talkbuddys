ALTER TABLE "profile" ALTER COLUMN "price_voice" SET DEFAULT 5;--> statement-breakpoint
ALTER TABLE "profile" ALTER COLUMN "price_video" SET DEFAULT 12;--> statement-breakpoint
ALTER TABLE "profile" ALTER COLUMN "balance" SET DEFAULT 0;--> statement-breakpoint
ALTER TABLE "wallet" ALTER COLUMN "balance" SET DEFAULT 0;--> statement-breakpoint
ALTER TABLE "wallet" ALTER COLUMN "total_credited" SET DEFAULT 0;