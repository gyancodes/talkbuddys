DO $$ BEGIN
  IF NOT EXISTS (SELECT 1 FROM pg_type WHERE typname = 'user_status') THEN
    CREATE TYPE "public"."user_status" AS ENUM('active', 'suspended', 'banned');
  END IF;
END $$;
--> statement-breakpoint
DO $$ BEGIN
  IF NOT EXISTS (SELECT 1 FROM pg_type WHERE typname = 'payout_status') THEN
    CREATE TYPE "public"."payout_status" AS ENUM('pending', 'processing', 'completed', 'failed');
  END IF;
END $$;
--> statement-breakpoint
ALTER TABLE "user" ADD COLUMN IF NOT EXISTS "status" "user_status" DEFAULT 'active' NOT NULL;--> statement-breakpoint
ALTER TABLE "call_session" ADD COLUMN IF NOT EXISTS "channel_name" text;--> statement-breakpoint
ALTER TABLE "call_session" ADD COLUMN IF NOT EXISTS "per_minute_rate" real;--> statement-breakpoint
ALTER TABLE "call_session" ADD COLUMN IF NOT EXISTS "total_amount" real;--> statement-breakpoint
ALTER TABLE "profile" ADD COLUMN IF NOT EXISTS "price_chat" integer DEFAULT 0;--> statement-breakpoint
ALTER TABLE "profile" ALTER COLUMN "balance" TYPE real USING "balance"::real;--> statement-breakpoint
ALTER TABLE "profile" ALTER COLUMN "earnings_total" TYPE real USING "earnings_total"::real;--> statement-breakpoint
ALTER TABLE "profile" ALTER COLUMN "earnings_pending" TYPE real USING "earnings_pending"::real;--> statement-breakpoint
ALTER TABLE "wallet" ALTER COLUMN "balance" TYPE real USING "balance"::real;--> statement-breakpoint
ALTER TABLE "wallet" ALTER COLUMN "total_credited" TYPE real USING "total_credited"::real;--> statement-breakpoint
ALTER TABLE "wallet" ALTER COLUMN "total_debited" TYPE real USING "total_debited"::real;--> statement-breakpoint
CREATE TABLE IF NOT EXISTS "audit_log" (
  "id" uuid PRIMARY KEY DEFAULT gen_random_uuid() NOT NULL,
  "admin_id" text NOT NULL REFERENCES "public"."user"("id") ON DELETE no action ON UPDATE no action,
  "action" text NOT NULL,
  "target_type" text NOT NULL,
  "target_id" text,
  "details" jsonb,
  "ip_address" text,
  "created_at" timestamp DEFAULT now() NOT NULL
);
--> statement-breakpoint
CREATE TABLE IF NOT EXISTS "verification_document" (
  "id" uuid PRIMARY KEY DEFAULT gen_random_uuid() NOT NULL,
  "user_id" text NOT NULL REFERENCES "public"."user"("id") ON DELETE cascade ON UPDATE no action,
  "document_type" text NOT NULL,
  "document_url" text NOT NULL,
  "status" "verification_status" DEFAULT 'pending' NOT NULL,
  "reviewed_by" text REFERENCES "public"."user"("id") ON DELETE no action ON UPDATE no action,
  "review_notes" text,
  "expires_at" timestamp,
  "created_at" timestamp DEFAULT now() NOT NULL,
  "updated_at" timestamp DEFAULT now() NOT NULL
);
--> statement-breakpoint
CREATE TABLE IF NOT EXISTS "payout" (
  "id" uuid PRIMARY KEY DEFAULT gen_random_uuid() NOT NULL,
  "companion_id" text NOT NULL REFERENCES "public"."user"("id") ON DELETE no action ON UPDATE no action,
  "amount" real NOT NULL,
  "status" "payout_status" DEFAULT 'pending' NOT NULL,
  "payment_method" text,
  "payment_details" jsonb,
  "processed_by" text REFERENCES "public"."user"("id") ON DELETE no action ON UPDATE no action,
  "processed_at" timestamp,
  "reference_id" text,
  "created_at" timestamp DEFAULT now() NOT NULL
);
--> statement-breakpoint
CREATE TABLE IF NOT EXISTS "admin_settings" (
  "id" uuid PRIMARY KEY DEFAULT gen_random_uuid() NOT NULL,
  "key" text NOT NULL,
  "value" jsonb NOT NULL,
  "updated_by" text REFERENCES "public"."user"("id") ON DELETE no action ON UPDATE no action,
  "updated_at" timestamp DEFAULT now() NOT NULL,
  CONSTRAINT "admin_settings_key_unique" UNIQUE("key")
);
