-- Manual migration script for wallet system
-- Run this if drizzle-kit push has interactive prompt issues
-- Execute with: psql $DATABASE_URL -f drizzle/manual_wallet_migration.sql

-- 1. Create new enums
DO $$ BEGIN
  CREATE TYPE "public"."wallet_tx_type" AS ENUM('credit_purchase', 'debit_call', 'payout', 'bonus', 'refund');
EXCEPTION
  WHEN duplicate_object THEN null;
END $$;

DO $$ BEGIN
  CREATE TYPE "public"."wallet_tx_status" AS ENUM('pending', 'success', 'failed');
EXCEPTION
  WHEN duplicate_object THEN null;
END $$;

-- 2. Create wallet table
CREATE TABLE IF NOT EXISTS "wallet" (
  "id" uuid PRIMARY KEY DEFAULT gen_random_uuid() NOT NULL,
  "user_id" text NOT NULL,
  "balance" integer DEFAULT 0 NOT NULL,
  "total_credited" integer DEFAULT 0 NOT NULL,
  "total_debited" integer DEFAULT 0 NOT NULL,
  "created_at" timestamp DEFAULT now() NOT NULL,
  "updated_at" timestamp DEFAULT now() NOT NULL,
  CONSTRAINT "wallet_user_id_unique" UNIQUE("user_id")
);

-- 3. Create wallet_transaction table
CREATE TABLE IF NOT EXISTS "wallet_transaction" (
  "id" uuid PRIMARY KEY DEFAULT gen_random_uuid() NOT NULL,
  "wallet_id" uuid NOT NULL,
  "user_id" text NOT NULL,
  "gateway_order_id" text,
  "gateway_payment_id" text,
  "amount_inr" real NOT NULL,
  "credits" integer NOT NULL,
  "type" "wallet_tx_type" NOT NULL,
  "status" "wallet_tx_status" DEFAULT 'pending' NOT NULL,
  "description" text,
  "metadata" jsonb,
  "created_at" timestamp DEFAULT now() NOT NULL,
  "updated_at" timestamp DEFAULT now() NOT NULL,
  CONSTRAINT "wallet_transaction_gateway_order_id_unique" UNIQUE("gateway_order_id")
);

-- 4. Add foreign keys
DO $$ BEGIN
  ALTER TABLE "wallet" ADD CONSTRAINT "wallet_user_id_user_id_fk"
    FOREIGN KEY ("user_id") REFERENCES "public"."user"("id") ON DELETE cascade ON UPDATE no action;
EXCEPTION
  WHEN duplicate_object THEN null;
END $$;

DO $$ BEGIN
  ALTER TABLE "wallet_transaction" ADD CONSTRAINT "wallet_transaction_wallet_id_wallet_id_fk"
    FOREIGN KEY ("wallet_id") REFERENCES "public"."wallet"("id") ON DELETE cascade ON UPDATE no action;
EXCEPTION
  WHEN duplicate_object THEN null;
END $$;

DO $$ BEGIN
  ALTER TABLE "wallet_transaction" ADD CONSTRAINT "wallet_transaction_user_id_user_id_fk"
    FOREIGN KEY ("user_id") REFERENCES "public"."user"("id") ON DELETE no action ON UPDATE no action;
EXCEPTION
  WHEN duplicate_object THEN null;
END $$;

-- 5. Add missing profile columns (if they don't exist)
ALTER TABLE "profile" ADD COLUMN IF NOT EXISTS "gender" text;
ALTER TABLE "profile" ADD COLUMN IF NOT EXISTS "languages" text[];
ALTER TABLE "profile" ADD COLUMN IF NOT EXISTS "interests" text[];
ALTER TABLE "profile" ADD COLUMN IF NOT EXISTS "dob" timestamp;
ALTER TABLE "profile" ADD COLUMN IF NOT EXISTS "address" text;
ALTER TABLE "profile" ADD COLUMN IF NOT EXISTS "phone" text;
ALTER TABLE "profile" ADD COLUMN IF NOT EXISTS "city" text;
ALTER TABLE "profile" ADD COLUMN IF NOT EXISTS "country" text;
ALTER TABLE "profile" ADD COLUMN IF NOT EXISTS "price_chat" integer DEFAULT 0;
ALTER TABLE "profile" ADD COLUMN IF NOT EXISTS "review_count" integer DEFAULT 0;
ALTER TABLE "profile" ADD COLUMN IF NOT EXISTS "earnings_total" integer DEFAULT 0;
ALTER TABLE "profile" ADD COLUMN IF NOT EXISTS "earnings_pending" integer DEFAULT 0;
ALTER TABLE "profile" ADD COLUMN IF NOT EXISTS "last_seen" timestamp;

-- 6. Handle the old 'earnings' column if it exists
-- Migrate data from 'earnings' to 'earnings_total' before dropping
DO $$ BEGIN
  IF EXISTS (SELECT 1 FROM information_schema.columns WHERE table_name = 'profile' AND column_name = 'earnings') THEN
    UPDATE "profile" SET "earnings_total" = COALESCE("earnings", 0) WHERE "earnings_total" = 0 OR "earnings_total" IS NULL;
    ALTER TABLE "profile" DROP COLUMN "earnings";
  END IF;
END $$;

-- 7. Add verification_status enum and column if missing
DO $$ BEGIN
  CREATE TYPE "public"."verification_status" AS ENUM('pending', 'approved', 'rejected');
EXCEPTION
  WHEN duplicate_object THEN null;
END $$;

ALTER TABLE "profile" ADD COLUMN IF NOT EXISTS "verification_status" "verification_status" DEFAULT 'pending';

-- Done!
SELECT 'Wallet migration completed successfully' AS status;
